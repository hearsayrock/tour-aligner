import { revalidatePath } from 'next/cache'
import { isDockMessageCursor, privateDockMessage, type DockPrivateChat } from '@/lib/chat-dock'
import { loadDockPrivateChats, loadMessages, loadPrivateChatAttentionCount } from '@/lib/chat-dock-server'
import { isIncomingPrivateChatRequest } from '@/lib/private-chat'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import type { ChatPage, ChatSummary } from '@/lib/mobile-private-chat'
import type { ManagedIdentity } from '@/lib/managed-identity'
import type { PrivateChatMessage } from '@/types/database'

function summary({ thread, partner, unread, preview, archived }: DockPrivateChat, identity: ManagedIdentity): ChatSummary {
  return { id: thread.id, partner: partner.name, partnerPhoto: partner.photo, status: thread.status, unread, preview,
    archived, controlVersion: thread.control_version,
    canUnblock: thread.status === 'blocked' && thread.blocked_by_kind === identity.kind && thread.blocked_by_id === identity.id,
    incoming: isIncomingPrivateChatRequest(thread, identity),
    requestAt: thread.status === 'pending' ? thread.last_message_at : null }
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const params = new URL(request.url).searchParams
    const threadId = params.get('threadId')
    if (threadId === null) {
      if (params.get('view') === 'attention') return { count: await loadPrivateChatAttentionCount(context) }
      const chats = await loadDockPrivateChats(context)
      const archived = params.get('folder') === 'archived'
      return { chats: chats.filter(chat => chat.archived === archived).map(chat => summary(chat, context.identity)),
        unreadCount: chats.filter(chat => !chat.archived && chat.unread).length }
    }
    if (!uuid.test(threadId)) throw new MobileError(400, 'Choose a chat.')
    const cursor = params.has('before') || params.has('beforeId')
      ? { createdAt: params.get('before') ?? '', id: params.get('beforeId') ?? '' } : undefined
    if (cursor && !isDockMessageCursor(cursor)) throw new MobileError(400, 'Choose a message to load from.')
    const [chat] = await loadDockPrivateChats(context, threadId)
    if (!chat) throw new MobileError(404, 'This chat is unavailable for the selected profile.')
    const page = await loadMessages(context, 'private', threadId, cursor)
    return { chat: summary(chat, context.identity), earlier: page.hasMoreMessages ? page.nextCursor : null,
      messages: (page.messages as PrivateChatMessage[]).map(message => privateDockMessage(message, context.identity, chat.partner.name)),
    } satisfies ChatPage
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const { threadId, operation, body, requestId, decision, note, requestAt, messageId, controlVersion } = await requestObject(request)
    if (typeof threadId !== 'string' || !uuid.test(threadId)) throw new MobileError(400, 'Choose a chat.')
    const actor = { p_thread_id: threadId, p_actor_kind: identity.kind, p_actor_id: identity.id }
    let result
    if (operation === 'reply') {
      if (typeof body !== 'string' || !body.trim() || typeof requestId !== 'string' || !uuid.test(requestId))
        throw new MobileError(400, 'Add a message and try again.')
      result = await supabase.rpc('send_mobile_private_chat', { ...actor, p_body: body.trim(), p_request_id: requestId })
    } else if (operation === 'review') {
      if ((decision !== 'accept' && decision !== 'deny' && decision !== 'deny_and_block') || typeof note !== 'string' ||
        (requestAt !== null && (typeof requestAt !== 'string' || !Number.isFinite(Date.parse(requestAt)))))
        throw new MobileError(400, 'Choose a response to this request.')
      result = await supabase.rpc('review_mobile_private_chat', { ...actor, p_action: decision, p_note: note, p_request_at: requestAt })
    } else if (operation === 'archive' || operation === 'unarchive' || operation === 'block' || operation === 'unblock') {
      if (typeof controlVersion !== 'number' || !Number.isSafeInteger(controlVersion) || controlVersion < 0 ||
        (note !== undefined && typeof note !== 'string')) throw new MobileError(400, 'Reopen the chat and try again.')
      result = await supabase.rpc('manage_private_chat', { ...actor, p_version: controlVersion, p_action: operation,
        p_note: operation === 'block' ? note : null })
    } else if (operation === 'read' && typeof messageId === 'string' && uuid.test(messageId)) {
      result = await supabase.rpc('read_private_chat_message', { ...actor, p_message_id: messageId })
    } else throw new MobileError(400, 'Choose a chat action.')
    if (result.error) throw result.error.code === 'P0001' ? new MobileError(409, result.error.message) : result.error
    revalidatePath('/dashboard')
    return { success: true }
  })
}
