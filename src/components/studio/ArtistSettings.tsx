'use client'
/**
 * FLUTTER HANDOFF: ArtistSettings
 * Widget: StatefulWidget, the Content, Look, Layout, Fonts and Links tabs of the editor's Settings sheet
 * Tokens: --ta-bg, --ta-surface, --ta-surface-alt, --ta-accent, --ta-text, --ta-muted,
 *   --tads-radius-2xl, --tads-radius-full, --tads-space-*
 */
import { useState } from 'react'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { buttonBaseClass, cx } from '@/components/ui/primitives'
import {
  ARTIST_FONTS,
  DEFAULT_FONTS,
  FONT_GROUPS,
  fontStack,
  googleFontsHref,
  resolveFonts,
} from '@/lib/studio/fonts'
import { getPreset } from '@/lib/studio/presets'
import { layouts, urlValue, type Look, type StudioDoc } from '@/lib/studio/model'
import { eyebrow, field, label } from './fieldStyles'
import { ThemePicker } from './ThemePicker'

export const artistSettings = ['Content', 'Look', 'Layout', 'Fonts', 'Links']

type Props = {
  panel: string
  name: string
  doc: StudioDoc
  change: (fn: (d: StudioDoc) => StudioDoc) => void
  /** Opens another popup, or adds the photo gallery first. */
  open: (target: string) => void
}

const card = 'rounded-ds-2xl bg-surface-2'
const row =
  'flex w-full items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-ink'

function ContentTab({ doc, open }: Props) {
  const f = doc.fields
  const gallery = doc.blocks.find((b) => b.blockType === 'gallery')
  const photos = gallery && 'images' in gallery.content ? gallery.content.images.length : 0
  const count = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : '')
  const items: [string, string, string][] = [
    ['Photo', 'Cover and profile photo', doc.look.cover ? 'Added' : ''],
    ['Identity', 'About you', [f.location_city, f.location_state].filter(Boolean).join(', ')],
    ['Tagline', 'Tagline', f.tagline],
    ['Description', 'Description', f.description],
    ['Details', 'Sound and details', count(doc.genres.length, 'genre')],
    ['Members', 'Band members', count(f.members?.split('\n').filter((m) => m.trim()).length ?? 0, 'member')],
    ['Story', 'Your story', doc.look.story ?? ''],
    ['Music', 'Music', count(doc.look.songs?.length ?? 0, 'song')],
    [gallery ? 'block:' + gallery.id : 'new:gallery', 'Photo gallery', count(photos, 'photo')],
    ['Shows', 'Shows', count(doc.shows.length, 'show')],
    ['Sections', 'Extra sections', ''],
  ]
  return (
    <ul className="space-y-2">
      {items.map(([target, title, value]) => (
        <li key={title}>
          <button type="button" className={cx(row, card, 'p-3 pl-4')} onClick={() => open(target)}>
            <span className="min-w-0">
              <span className="block font-semibold">{title}</span>
              <span className="block truncate text-sm text-text-secondary">{value || 'Not added yet'}</span>
            </span>
            <ChevronRight size={18} aria-hidden className="flex-none" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function LookTab({ doc, change }: Props) {
  const look = (p: Partial<Look>) => change((d) => ({ ...d, look: { ...d.look, ...p } }))
  const accent = (doc.look.accent || getPreset(doc.look.preset).theme.accent).toLowerCase()
  return (
    <>
      <div role="group" aria-label="Visual direction">
        <p className={label}>Visual direction</p>
        <ThemePicker value={doc.look.preset} onChange={(preset) => look({ preset, accent: '' })} />
      </div>
      <div>
        <p className={label}>Accent color</p>
        <div className="flex items-center gap-3">
          <input
            type="color"
            aria-label="Accent color"
            className="h-12 w-16 cursor-pointer bg-transparent"
            value={accent}
            onChange={(e) => look({ accent: e.target.value })}
          />
          <span className="font-ds-mono text-sm text-text-secondary">{accent.toUpperCase()}</span>
        </div>
        <p className="mt-1.5 text-sm text-text-secondary">Your highlight color.</p>
      </div>
    </>
  )
}

const layoutNames: Record<Look['layout'], [string, string]> = {
  poster: ['Poster', 'Name big, bottom left, over the photo'],
  centered: ['Centered', 'Everything centered over the photo'],
  top: ['Top', 'Name up top, details and buttons at the bottom'],
  right: ['Right', 'Name flush right, photo on the left'],
  cover: ['Cover', 'Photo as a cover on top, name below it'],
}
// A small phone drawn in the artist's colors: photo height, then x/y of the name, details and button.
const thumbs: Record<Look['layout'], { photo: number; name: number[][]; chips: number[]; button: number[] }> =
  {
    poster: {
      photo: 80,
      name: [
        [6, 38, 32],
        [6, 48, 26],
      ],
      chips: [6, 60],
      button: [6, 68],
    },
    centered: {
      photo: 80,
      name: [
        [14, 28, 32],
        [18, 38, 24],
      ],
      chips: [23, 50],
      button: [16, 60],
    },
    top: {
      photo: 80,
      name: [
        [6, 8, 32],
        [6, 18, 26],
      ],
      chips: [6, 60],
      button: [6, 68],
    },
    right: {
      photo: 80,
      name: [
        [22, 38, 32],
        [28, 48, 26],
      ],
      chips: [40, 60],
      button: [26, 68],
    },
    cover: {
      photo: 46,
      name: [
        [6, 50, 32],
        [6, 60, 26],
      ],
      chips: [6, 71],
      button: [32, 71],
    },
  }

function LayoutTab({ doc, change }: Props) {
  return (
    <>
      <p className="text-sm text-text-secondary">
        Where your name and photo sit on the Home page. Everything stays, it just moves.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {layouts.map((id) => {
          const t = thumbs[id]
          const selected = doc.look.layout === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => change((d) => ({ ...d, look: { ...d.look, layout: id } }))}
              className={cx(
                'rounded-ds-2xl border-2 bg-surface-2 p-3 text-left focus-visible:outline-2 focus-visible:outline-ink',
                selected ? 'border-(--ta-accent)' : 'border-transparent',
              )}
            >
              <svg viewBox="0 0 60 80" className="mx-auto block h-28 w-auto" aria-hidden>
                <rect width="60" height="80" rx="6" fill="var(--ta-bg)" />
                <rect width="60" height={t.photo} rx="6" fill="var(--ta-accent)" opacity="0.38" />
                {t.name.map(([x, y, width], i) => (
                  <rect key={i} x={x} y={y} width={width} height="8" rx="1.5" fill="var(--ta-text)" />
                ))}
                <rect x={t.chips[0]} y={t.chips[1]} width="14" height="4" rx="2" fill="var(--ta-muted)" />
                <rect x={t.button[0]} y={t.button[1]} width="24" height="6" rx="3" fill="var(--ta-accent)" />
              </svg>
              <span className="mt-2.5 block font-ds-display text-xl font-extrabold uppercase leading-none">
                {layoutNames[id][0]}
              </span>
              <span className="mt-1 block text-xs text-text-secondary">{layoutNames[id][1]}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

const slots = [
  ['heading', 'Headings', 'Page titles like Shows and About'],
  ['body', 'Body', 'Paragraphs and small text'],
  ['name', 'Band name', 'The big name on your Home page'],
] as const
type Slot = (typeof slots)[number][0]

function FontsTab({ name, doc, change }: Props) {
  const [openSlot, setOpenSlot] = useState<Slot | null>(null)
  const current = resolveFonts(doc.look.fonts)
  const stored = doc.look.fonts
  const href = googleFontsHref(ARTIST_FONTS)
  const save = (fonts: Look['fonts']) => change((d) => ({ ...d, look: { ...d.look, fonts } }))
  function choose(slot: Slot, id: string) {
    const next = { ...stored, [slot]: id }
    if (!id) delete next.name
    save(next)
  }
  const face = (font: (typeof ARTIST_FONTS)[number]) => ({
    fontFamily: fontStack(font),
    fontWeight: font.body ? 600 : font.weight,
    textTransform: font.uppercase ? ('uppercase' as const) : undefined,
  })
  const option = (slot: Slot, id: string, selected: boolean, text: React.ReactNode) => (
    <button
      key={id || 'same'}
      type="button"
      aria-pressed={selected}
      onClick={() => choose(slot, id)}
      className={cx(row, 'rounded-ds-xl px-3 py-2.5', selected && 'bg-ink/15')}
    >
      <span className="min-w-0">{text}</span>
      {selected && <Check size={16} aria-hidden className="flex-none" />}
    </button>
  )
  return (
    <>
      {href && <link rel="stylesheet" href={href} precedence="default" />}
      <div className={cx(card, 'p-4')}>
        <p className="break-words text-4xl leading-none" style={face(current.name)}>
          {name}
        </p>
        <p className="mt-3 text-2xl text-(--ta-accent)" style={face(current.heading)}>
          Upcoming shows
        </p>
        <p className="mt-2 text-sm text-text-secondary" style={{ fontFamily: fontStack(current.body) }}>
          Fast, loud and short. A 24 minute set leaves time for a second sandwich.
        </p>
      </div>
      <ul className="space-y-2">
        {slots.map(([slot, title, hint]) => {
          const font = current[slot]
          const isOpen = openSlot === slot
          const follows = slot === 'name' && !stored.name
          return (
            <li key={slot} className={card}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenSlot(isOpen ? null : slot)}
                className={cx(row, 'rounded-ds-2xl p-3')}
              >
                <span className="min-w-0">
                  <span className={cx(eyebrow, 'block text-text-secondary')}>{title}</span>
                  <span className="mt-1 block truncate text-xl" style={face(font)}>
                    {font.label}
                  </span>
                  <span className="block text-xs text-text-secondary">
                    {follows ? 'Same as headings' : hint}
                  </span>
                </span>
                <ChevronDown size={18} aria-hidden className={cx('flex-none', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="px-2 pb-2" role="group" aria-label={title + ' font'}>
                  {slot === 'name' &&
                    option(
                      slot,
                      '',
                      follows,
                      <span className="text-sm font-semibold">Same as headings</span>,
                    )}
                  {FONT_GROUPS.map((group) => {
                    const fonts = ARTIST_FONTS.filter((f) => f.group === group && (slot !== 'body' || f.body))
                    return (
                      fonts.length > 0 && (
                        <div key={group}>
                          <p className={cx(eyebrow, 'px-3 pb-1 pt-3 text-text-secondary')}>{group}</p>
                          {fonts.map((f) =>
                            option(
                              slot,
                              f.id,
                              !follows && font.id === f.id,
                              <>
                                <span className="block text-xl" style={face(f)}>
                                  {f.label}
                                </span>
                                {f.note && (
                                  <span className="block text-xs text-text-secondary">{f.note}</span>
                                )}
                              </>,
                            ),
                          )}
                        </div>
                      )
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className={cx(buttonBaseClass('secondary'), 'artist-outline w-full')}
        disabled={
          stored.heading === DEFAULT_FONTS.heading && stored.body === DEFAULT_FONTS.body && !stored.name
        }
        onClick={() => save(DEFAULT_FONTS)}
      >
        Back to TourAligner fonts
      </button>
    </>
  )
}

// A handle on its own gets the service's address put in front of it.
const links = [
  ['instagram_url', 'Instagram', '@yourband', 'A handle or a link.', 'https://instagram.com/'],
  ['tiktok_url', 'TikTok', '@yourband', 'A handle or a link.', 'https://tiktok.com/@'],
  ['facebook_url', 'Facebook', 'facebook.com/yourband', 'Your page link.', ''],
  ['twitter_url', 'X', '@yourband', 'A handle or a link.', 'https://x.com/'],
  ['website_url', 'Website or merch', 'yourband.com', 'Optional.', ''],
] as const

/** A full link, '' for an empty box, or null when it is not a link yet. */
function readSocial(raw: string, base: string) {
  const value = raw.trim()
  if (!value) return ''
  if (base && /^(@[A-Za-z0-9_.-]+|[A-Za-z0-9_-]+)$/.test(value)) return base + value.replace(/^@/, '')
  if (/\s/.test(value)) return null
  const url = urlValue(/^https?:\/\//i.test(value) ? value : 'https://' + value)
  return url && new URL(url).hostname.includes('.') ? url : null
}

function LinkField({
  item: [key, title, placeholder, hint, base],
  doc,
  change,
}: {
  item: (typeof links)[number]
  doc: StudioDoc
  change: Props['change']
}) {
  const [raw, setRaw] = useState(doc.fields[key] ?? '')
  const [bad, setBad] = useState(false)
  // Only whole links are saved; half typed text stays in the box.
  const save = (value: string) => change((d) => ({ ...d, fields: { ...d.fields, [key]: value } }))
  return (
    <div>
      <p className={label}>{title}</p>
      <input
        aria-label={title}
        className={field}
        inputMode="url"
        autoCapitalize="none"
        placeholder={placeholder}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value)
          setBad(false)
          const value = readSocial(e.target.value, base)
          if (value !== null) save(value)
        }}
        onBlur={() => {
          const value = readSocial(raw, base)
          if (value === null) setBad(true)
          else setRaw(value)
        }}
      />
      <p className="mt-1.5 text-sm text-text-secondary" role={bad ? 'alert' : undefined}>
        {bad ? "That doesn't look like a link or a handle." : hint}
      </p>
    </div>
  )
}

export function ArtistSettings(props: Props) {
  const { panel, doc, change } = props
  return (
    <div className="space-y-5">
      {panel === 'Content' && <ContentTab {...props} />}
      {panel === 'Look' && <LookTab {...props} />}
      {panel === 'Layout' && <LayoutTab {...props} />}
      {panel === 'Fonts' && <FontsTab {...props} />}
      {panel === 'Links' &&
        links.map((item) => <LinkField key={item[0]} item={item} doc={doc} change={change} />)}
    </div>
  )
}
