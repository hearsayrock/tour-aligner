'use client'
/**
 * FLUTTER HANDOFF: ChatHeaderButton
 * Widget: StatelessWidget (an icon button with an unread badge in the app bar)
 * Tokens: --tads-ink, --tads-brand, --tads-on-brand, --tads-surface-2, --tads-radius-full
 *
 * Phones only. Opens the full-screen chat inbox from the header, in place of the floating
 * "Chats" pill. Shows only where a chat dock exists.
 */
import { useSyncExternalStore } from 'react'
import { MessageSquare } from 'lucide-react'
import {
  emptyChatDockSummary,
  openChatInbox,
  readChatDockSummary,
  subscribeChatDockSummary,
} from '@/lib/chat-dock-events'

export function ChatHeaderButton() {
  const { available, unread } = useSyncExternalStore(
    subscribeChatDockSummary,
    readChatDockSummary,
    () => emptyChatDockSummary
  )
  if (!available) return null
  return (
    <button
      type="button"
      onClick={openChatInbox}
      aria-label={unread > 0 ? `Chats, ${unread} unread` : 'Chats'}
      className="workspace-icon-button relative md:hidden"
    >
      <MessageSquare size={22} aria-hidden />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-on-brand"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  )
}
