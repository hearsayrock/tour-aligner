/**
 * FLUTTER HANDOFF: ArtistAbout
 * Widget: StatelessWidget (ListView); the edit wrappers and photo viewer belong to the parent
 * Tokens: --ta-surface, --ta-surface-alt, --ta-accent, --ta-on-accent, --ta-muted, --ta-text,
 *   --tads-radius-2xl, --tads-radius-full, --tads-space-*
 */
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowUpRight, AtSign, Globe, MapPin, Mic2, Radio, Timer } from 'lucide-react'
import { buttonBaseClass } from '@/components/ui/primitives'
import type { GalleryBlockContent } from '@/components/profile-page/blocks/profile-page-blocks'

type Photo = GalleryBlockContent['images'][number]

const factIcons = {
  home: MapPin,
  radius: Radio,
  length: Timer,
  sound: Mic2,
}

export function AboutFacts({ facts }: { facts: [keyof typeof factIcons, string, string][] }) {
  return (
    <dl className="artist-facts">
      {facts
        .filter(([, , value]) => value)
        .map(([key, label, value]) => {
          const Icon = factIcons[key]
          return (
            <div key={key}>
              <Icon size={18} aria-hidden="true" />
              <dt className="artist-eyebrow">{label}</dt>
              <dd>{value}</dd>
            </div>
          )
        })}
    </dl>
  )
}

/** One member per line. "Name - Role" shows the role under the name. */
export function AboutMembers({ members }: { members: string[] }) {
  return (
    <>
      <h3 className="artist-eyebrow">On stage</h3>
      <ul className="artist-members">
        {members.map((member, i) => {
          const [name, ...role] = member.split(' - ')
          return (
            <li key={i}>
              <span aria-hidden="true">{name.charAt(0)}</span>
              <div>
                <strong>{name}</strong>
                {role.length > 0 && <small>{role.join(' - ')}</small>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function AboutPhotos({ images, onPhoto }: { images: Photo[]; onPhoto: (image: Photo) => void }) {
  return (
    <>
      <h3 className="artist-eyebrow">Photos</h3>
      <ul className="artist-photos">
        {images.map((image, i) => (
          <li key={image.id}>
            <button
              type="button"
              aria-label={'Open photo: ' + (image.alt || i + 1)}
              onClick={() => onPhoto(image)}
            >
              <Image unoptimized src={image.url} alt="" fill sizes="(min-width: 760px) 280px, 50vw" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function AboutLinks({ links }: { links: { key: string; label: string; url: string }[] }): ReactNode {
  return (
    <>
      <h3 className="artist-eyebrow">Find them online</h3>
      <ul className="artist-social">
        {links.map((link) => (
          <li key={link.key}>
            <a href={link.url} target="_blank" rel="noreferrer">
              <SocialIcon service={link.key} />
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

// The icon set has no brand marks, so these are the prototype's simple line versions.
function SocialIcon({ service }: { service: string }) {
  const line = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  if (service === 'instagram_url')
    return (
      <svg {...line}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
      </svg>
    )
  if (service === 'facebook_url')
    return (
      <svg {...line}>
        <circle cx="12" cy="12" r="9.5" />
        <path d="M13.5 20.5v-7h2.4l.4-2.8h-2.8V9.1c0-.8.3-1.3 1.4-1.3h1.5V5.3c-.3 0-1.1-.1-2.1-.1-2.2 0-3.6 1.3-3.6 3.7v2h-2.4v2.8h2.4v7" />
      </svg>
    )
  if (service === 'tiktok_url')
    return (
      <svg {...line}>
        <path d="M14.5 3v11.2a3.7 3.7 0 1 1-3.7-3.7" />
        <path d="M14.5 3c.3 2.6 2.1 4.4 4.7 4.6" />
      </svg>
    )
  const Icon = service === 'twitter_url' ? AtSign : Globe
  return <Icon size={18} aria-hidden="true" />
}

export function AboutSignUp({ name }: { name: string }) {
  return (
    <div className="artist-signup" data-theme="light">
      <div>
        <Image src="/touraligner/brand/touraligner-logo.svg" alt="TourAligner" width={109} height={30} />
        <p>{name} Myspaced the hell out of their page. Your turn.</p>
      </div>
      <Link className={buttonBaseClass()} href="/signup">
        Create your own
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>
    </div>
  )
}
