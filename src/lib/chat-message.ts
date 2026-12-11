export type ChatMessageCursor = { createdAt: string; id: string }
export type ChatMessage = {
  id: string
  created_at: string
  body: string
  own: boolean
  system: boolean
  sender: string
}

// Historical system rows store the optional comment after the action sentence.
export function splitChatAction(body: string) {
  const separator = '. Note: '
  const at = body.indexOf(separator)
  return at < 0 ? { title: body, note: null } : {
    title: body.slice(0, at + 1),
    note: body.slice(at + separator.length),
  }
}
