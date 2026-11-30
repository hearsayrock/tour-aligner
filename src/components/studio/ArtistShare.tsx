/**
 * FLUTTER HANDOFF: ArtistShare
 * Widget: StatefulWidget (copied message) inside the share sheet; share_plus + Clipboard
 * Data: the cover image the server draws at /bands/{slug}/cover.png
 * Tokens: --ta-bg, --ta-surface-alt, --ta-text, --ta-muted, --ta-accent, --tads-radius-2xl,
 *   --tads-radius-full, --tads-space-*
 */
import { useState } from 'react'
import { Check, Copy, Mail, MessageSquare, Share2 } from 'lucide-react'
import { buttonBaseClass } from '@/components/ui/primitives'

export function ArtistShare({ name, href, url }: { name: string; href: string; url: string }) {
  const [copied, setCopied] = useState('')
  const message = name + ' on TourAligner'
  const outline = buttonBaseClass('secondary') + ' artist-outline'
  return (
    <div className="artist-share">
      <figure>
        {/* The same picture a text or social app shows for this link. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={href + '/cover.png'} alt={name + ' link preview'} width={1200} height={630} />
        <figcaption>
          This is how the link previews when it is sent. <span>{location.host + href}</span>
        </figcaption>
      </figure>
      <label className="artist-eyebrow" htmlFor="artist-share-link">
        Profile link
      </label>
      <div className="artist-share-link">
        <input id="artist-share-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className={buttonBaseClass() + ' artist-accent'}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              setCopied('Link copied')
              setTimeout(() => setCopied(''), 2000)
            } catch {
              setCopied('Select the link to copy it.')
            }
          }}
        >
          {copied === 'Link copied' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {copied === 'Link copied' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="artist-share-ways">
        {typeof navigator.share === 'function' && (
          <button
            type="button"
            className={outline}
            onClick={() => void navigator.share({ title: message, url }).catch(() => {})}
          >
            <Share2 size={18} aria-hidden /> Share…
          </button>
        )}
        <a className={outline} href={'sms:?&body=' + encodeURIComponent(message + ' ' + url)}>
          <MessageSquare size={18} aria-hidden /> Text
        </a>
        <a
          className={outline}
          href={'mailto:?subject=' + encodeURIComponent(message) + '&body=' + encodeURIComponent(url)}
        >
          <Mail size={18} aria-hidden /> Email
        </a>
      </div>
      <p role="status">{copied}</p>
    </div>
  )
}
