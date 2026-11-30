import { MessageCircle, UserCheck, UserPlus } from 'lucide-react'

// Hero button contents: short on phones, spelled out on wider screens (see artist-studio.css).
export function ChatLabel() {
  return (
    <>
      <MessageCircle size={18} aria-hidden="true" className="artist-narrow-only" />
      <span className="artist-narrow-only">Chat</span>
      <span className="artist-wide-only">Private chat</span>
    </>
  )
}

export function FollowLabel({ following = false }: { following?: boolean }) {
  const Icon = following ? UserCheck : UserPlus
  return (
    <>
      <Icon size={20} aria-hidden="true" />
      <span className="artist-wide-only">{following ? 'Following' : 'Follow'}</span>
    </>
  )
}
