import type { ChatMessage, ChatMessageCursor } from './chat-message'
import type { PrivateChatStatus } from '../types/database'

export type ChatSummary = {
  id: string
  partner: string
  partnerPhoto: string | null
  status: PrivateChatStatus
  incoming: boolean
  unread: boolean
  preview: string
  requestAt: string | null
}

export type ChatPage = {
  chat: ChatSummary
  messages: ChatMessage[]
  earlier: ChatMessageCursor | null
}
