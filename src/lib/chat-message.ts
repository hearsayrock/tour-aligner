export type ChatMessageCursor = { createdAt: string; id: string }
export type ChatMessage = {
  id: string
  created_at: string
  body: string
  own: boolean
  system: boolean
  sender: string
}
