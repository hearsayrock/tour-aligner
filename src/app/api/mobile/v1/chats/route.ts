import { revalidatePath } from 'next/cache'
import { isDockMessageCursor, privateDockMessage, type DockPrivateChat } from '@/lib/chat-dock'
import { loadDockPrivateChats, loadMessages } from '@/lib/chat-dock-server'
import { isIncomingPrivateChatRequest } from '@/lib/private-chat'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import type { ChatPage, ChatSummary } from '@/lib/mobile-private-chat'
import type { ManagedIdentity } from '@/lib/managed-identity'
import type { PrivateChatMessage } from '@/types/database'

function summary({ thread, partner, unread, preview }: DockPrivateChat, identity: ManagedIdentity): ChatSummary {
  return { id: thread.id, partner: partner.name, partnerPhoto: partner.photo, status: thread.status, unread, preview,
    incoming: isIncomingPrivateChatRequest(thread, identity),
    requestAt: thread.status === 'pending' ? thread.last_message_at : null }
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const params = new URL(request.url).searchParams
    const threadId = params.get('threadId')
    if (threadId === null) {
      const chats = await loadDockPrivateChats(context)
      return { chats: chats.filter(chat => !chat.archived).map(chat => summary(chat, context.identity)) }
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
    const { threadId, operation, body, requestId, decision, note, requestAt, messageId } = await requestObject(request)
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
    } else if (operation === 'read' && typeof messageId === 'string' && uuid.test(messageId)) {
      result = await supabase.rpc('read_private_chat_message', { ...actor, p_message_id: messageId })
    } else throw new MobileError(400, 'Choose a chat action.')
    if (result.error) throw result.error.code === 'P0001' ? new MobileError(409, result.error.message) : result.error
    revalidatePath('/dashboard')
    return { success: true }
  })
}
