'use client'

import type { ChatProfile } from '@/lib/chat-dock'

type OpenChat = { scope: string; profile: ChatProfile; threadId?: string }
const OPEN_CHAT_EVENT = 'touraligner:open-chat'
let queuedChat: OpenChat | null = null

// A profile button can hydrate before the suspended root host. Keep the request
// until the dock listener mounts, rather than dropping that first click.
export function openChatDock(chat: OpenChat) {
  queuedChat = chat
  window.dispatchEvent(new Event(OPEN_CHAT_EVENT))
}

export function subscribeChatDock(onOpen: (chat: OpenChat) => void) {
  function receive() {
    if (!queuedChat) return
    const chat = queuedChat
    queuedChat = null
    onOpen(chat)
  }
  window.addEventListener(OPEN_CHAT_EVENT, receive)
  receive()
  return () => window.removeEventListener(OPEN_CHAT_EVENT, receive)
}

type DockLocationRequest = { threadId: string | null; backstageId?: string }

export function readChatDockLocation(search: string): DockLocationRequest | null {
  const params = new URLSearchParams(search)
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  const backstageId = params.get('backstageChat')
  if (backstageId && uuid.test(backstageId)) return { threadId: null, backstageId }
  const threadId = params.get('chat')
  if (threadId && uuid.test(threadId)) return { threadId }
  return params.get('chats') === 'open' ? { threadId: null } : null
}

export function subscribeChatDockLocation(onOpen: (request: DockLocationRequest) => boolean) {
  function receive() {
    const url = new URL(window.location.href)
    const request = readChatDockLocation(url.search)
    if (!request || !onOpen(request)) return
    url.searchParams.delete('chat')
    url.searchParams.delete('chats')
    url.searchParams.delete('backstageChat')
    // Let Next update its own URL too. Passing its internal history state makes
    // a profile refresh replay the consumed link and reopen the previous chat.
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }
  window.addEventListener('popstate', receive)
  receive()
  return () => window.removeEventListener('popstate', receive)
}

// Header buttons live outside the dock. They need to know that a dock exists, how
// many conversations are unread, and how to open the inbox.
const OPEN_INBOX_EVENT = 'touraligner:open-inbox'
type DockSummary = { available: boolean; unread: number }
let summary: DockSummary = { available: false, unread: 0 }
const summaryListeners = new Set<() => void>()

export function setChatDockSummary(next: DockSummary) {
  if (next.available === summary.available && next.unread === summary.unread) return
  summary = next
  summaryListeners.forEach((listener) => listener())
}

export function subscribeChatDockSummary(listener: () => void) {
  summaryListeners.add(listener)
  return () => {
    summaryListeners.delete(listener)
  }
}

export const readChatDockSummary = () => summary
export const emptyChatDockSummary: DockSummary = { available: false, unread: 0 }

export function openChatInbox() {
  window.dispatchEvent(new Event(OPEN_INBOX_EVENT))
}

export function subscribeChatInbox(onOpen: () => void) {
  window.addEventListener(OPEN_INBOX_EVENT, onOpen)
  return () => window.removeEventListener(OPEN_INBOX_EVENT, onOpen)
}
