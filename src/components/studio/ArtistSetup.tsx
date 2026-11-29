'use client'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Camera, ExternalLink, X } from 'lucide-react'
import { buttonBaseClass, cx } from '@/components/ui/primitives'
import { THEME_PRESETS, getPreset } from '@/lib/studio/presets'
import { createStudioArtist, studioWrite } from '@/app/actions/studio'
import { uploadStudioPhoto } from '@/lib/studio/upload'
import {
  artistTypes,
  musicServices,
  spotifyEmbed,
  urlValue,
  type Changes,
  type MusicService,
} from '@/lib/studio/model'
import { PhonePreview } from './PhonePreview'
import { PhotoPosition } from './PhotoPosition'
import { clearSetupDraft, loadSetupDraft, saveSetupDraft } from '@/lib/studio/setup-draft'
import { findAppleArtists, type AppleMatch } from '@/lib/studio/apple'
import { StudioSheet } from './StudioSheet'
import './studio.css'
import './setup.css'

const steps = [
  { title: 'Who are you?', blurb: "A name and where you're from. That's it.", optional: false },
  { title: 'Pick a look', blurb: 'Choose a direction, add a photo if you have one.', optional: true },
  { title: 'Got music online?', blurb: "Your songs show up on your page. Skip it if you'd rather add it later.", optional: true },
]

const musicHosts: [string, MusicService][] = [
  ['spotify.com', 'spotify_url'],
  ['music.apple.com', 'apple_music_url'],
  ['soundcloud.com', 'soundcloud_url'],
  ['youtube.com', 'youtube_url'],
  ['youtu.be', 'youtube_url'],
  ['bandcamp.com', 'bandcamp_url'],
]

function readLink(value: string) {
  const text = value.trim()
  const url = urlValue(/^https?:\/\//i.test(text) ? text : 'https://' + text)
  if (!text.includes('.') || !url) return null
  const host = new URL(url).hostname
  const service = musicHosts.find(([end]) => host === end || host.endsWith('.' + end))?.[1]
  return { url, service }
}

const eyebrow = 'font-ds-mono text-xs font-semibold uppercase tracking-widest'
const label = cx(eyebrow, 'mb-2 block text-text-secondary')
const field =
  'h-12 w-full rounded-full border border-transparent bg-surface-2 px-4 text-base text-ink placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
const chip =
  'inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

export function ArtistSetup({ returnTo }: { returnTo: string | null }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [type, setType] = useState('band')
  const [hometown, setHometown] = useState('')
  const [preset, setPreset] = useState('basement')
  const [accent, setAccent] = useState('')
  const [links, setLinks] = useState<Partial<Record<MusicService, string>>>({})
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [localCover, setLocalCover] = useState('')
  const [focus, setFocus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [id] = useState(() => crypto.randomUUID())

  useEffect(
    () => () => {
      if (localCover) URL.revokeObjectURL(localCover)
    },
    [localCover]
  )

  // Look the band up on Apple Music by the name they already typed, so there is nothing to paste.
  const [apple, setApple] = useState<{ name: string; matches: AppleMatch[] }>({ name: '', matches: [] })
  const searchName = step === 2 ? name.trim() : ''
  useEffect(() => {
    if (!searchName) return
    let current = true
    findAppleArtists(searchName)
      .catch(() => [])
      .then((matches) => current && setApple({ name: searchName, matches }))
    return () => {
      current = false
    }
  }, [searchName])
  const searching = !!searchName && apple.name !== searchName

  // Bring back unfinished answers, then keep saving them as they change.
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    let current = true
    void loadSetupDraft().then((draft) => {
      if (!current) return
      if (draft) {
        setStep(draft.step)
        setName(draft.name)
        setType(draft.type)
        setHometown(draft.hometown)
        setPreset(draft.preset)
        setAccent(draft.accent)
        setFocus(draft.focus)
        setLinks(draft.links)
        setLink(draft.link)
        setFile(draft.file)
        setLocalCover(draft.file ? URL.createObjectURL(draft.file) : '')
      }
      setRestored(true)
    })
    return () => {
      current = false
    }
  }, [])
  useEffect(() => {
    // Once the artist exists there is nothing left to restore (and restoring could create it twice).
    if (!restored || created) return
    if (!name.trim()) void clearSetupDraft()
    else
      void saveSetupDraft({ step, name, type, hometown, preset, accent, focus, links, link, file })
  }, [restored, created, step, name, type, hometown, preset, accent, focus, links, link, file])

  function startOver() {
    void clearSetupDraft()
    setStep(0)
    setName('')
    setType('band')
    setHometown('')
    setPreset('basement')
    setAccent('')
    setFocus('')
    setLinks({})
    setLink('')
    setFile(null)
    setLocalCover('')
  }

  const palette = getPreset(preset)
  const current = steps[step]
  const last = step === steps.length - 1
  const locked = busy || !!created
  const detected = link ? readLink(link)?.service : undefined

  function changes(music: Partial<Record<MusicService, string>>): Changes {
    const comma = hometown.lastIndexOf(',')
    const source = Object.keys(music)[0] as MusicService | undefined
    const spotify = music.spotify_url
    return {
      look: {
        preset,
        ...(accent && { accent }),
        ...(focus && { focus }),
        ...(source && { musicSource: source }),
      },
      fields: {
        artist_type: type,
        location_city: (comma < 0 ? hometown : hometown.slice(0, comma)).trim(),
        location_state: comma < 0 ? '' : hometown.slice(comma + 1).trim(),
        ...music,
        ...(spotify && spotifyEmbed(spotify) ? { featured_track_url: spotify } : {}),
      },
    }
  }

  const preview = changes(links)
  const previewData = {
    name,
    changes: { ...preview, look: { ...preview.look, ...(localCover && { cover: localCover }) } },
  }

  /** Returns the links including the typed one, or null when the typed text is not a music link. */
  function addLink() {
    setLinkError('')
    const found = readLink(link)
    if (!found) {
      setLinkError("That doesn't look like a link. Paste the full address, like open.spotify.com/artist/…")
      return null
    }
    if (!found.service) {
      setLinkError("That isn't a music link. Try Spotify, Apple Music, Bandcamp, SoundCloud or YouTube.")
      return null
    }
    const next = { ...links, [found.service]: found.url }
    setLinks(next)
    setLink('')
    return next
  }

  async function create(music: Partial<Record<MusicService, string>>) {
    setError('')
    setBusy(true)
    try {
      const patch = changes(music)
      const result = created ? { slug: created } : await createStudioArtist(id, name.trim(), patch)
      if (!result.slug)
        throw Error(('error' in result && result.error) || 'Could not create this artist.')
      setCreated(result.slug)
      void clearSetupDraft()
      if (file) {
        const cover = await uploadStudioPhoto(file, 'artist', id)
        const saved = await studioWrite('artist', id, 1, 'save', {
          ...patch,
          look: { ...patch.look, cover },
        })
        if (saved.error) throw Error(saved.error)
      }
      router.push(returnTo || '/bands/' + result.slug + '?edit=1')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish setup.')
      setBusy(false)
    }
  }

  function next(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    if (!last) {
      setStep(step + 1)
      return
    }
    const music = link.trim() ? addLink() : links
    if (music) void create(music)
  }

  return (
    <div data-theme="cocoa" className="flex min-h-svh flex-col bg-page text-ink">
      <header className="flex items-center gap-3 px-4 py-3 lg:px-8">
        <button
          type="button"
          aria-label="Back"
          disabled={step === 0 || locked}
          onClick={() => setStep(step - 1)}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-30"
        >
          <ArrowLeft size={20} aria-hidden />
        </button>
        <ol className="flex flex-1 gap-1.5" aria-label="Setup progress">
          {steps.map((item, index) => (
            <li key={item.title} className="flex-1" aria-current={index === step ? 'step' : undefined}>
              <span className={cx('block h-1.5 rounded-full', index <= step ? 'bg-brand' : 'bg-ink/20')} />
              <span className="sr-only">
                Step {index + 1}: {item.title}
              </span>
            </li>
          ))}
        </ol>
        <Image
          src="/touraligner/brand/touraligner-mark.svg"
          alt="TourAligner"
          width={32}
          height={40}
          className="hidden lg:block"
        />
      </header>

      <form className="flex flex-1 flex-col" onSubmit={next}>
        <div className="flex-1 lg:grid lg:grid-cols-2 lg:gap-10 lg:px-8">
          <div className="w-full max-w-xl px-5 pb-6 pt-2 lg:px-0">
            <div className="flex items-center justify-between gap-3">
              <p className={cx(eyebrow, 'text-brand-text')}>
                Quick setup · {step + 1} of {steps.length}
              </p>
              {!!name && !locked && (
                <button
                  type="button"
                  className="min-h-9 text-sm font-semibold text-text-secondary underline underline-offset-2"
                  onClick={startOver}
                >
                  Start over
                </button>
              )}
            </div>
            <h1 className="mt-2 font-ds-display text-5xl font-extrabold uppercase leading-none lg:text-6xl">
              {current.title}
            </h1>
            <p className="mt-2 text-base text-text-secondary">{current.blurb}</p>

            <fieldset disabled={locked} className="mt-6 min-w-0 space-y-5">
              {step === 0 && (
                <>
                  <div>
                    <label htmlFor="setup-name" className={label}>
                      {type === 'solo' || type === 'dj' ? 'Artist name' : 'Band name'}
                    </label>
                    <input
                      id="setup-name"
                      required
                      autoFocus
                      autoComplete="off"
                      maxLength={160}
                      placeholder="What do people call you?"
                      className={field}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <p className="mt-1.5 text-sm text-text-secondary">
                      Your artist name and public address are locked after setup.
                    </p>
                  </div>
                  <div role="group" aria-labelledby="setup-type">
                    <p id="setup-type" className={label}>
                      What are you?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(artistTypes).map(([value, text]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={type === value}
                          onClick={() => setType(value)}
                          className={cx(
                            chip,
                            type === value ? 'border-brand bg-brand text-on-brand' : 'border-border-strong text-ink'
                          )}
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="setup-home" className={label}>
                      Hometown
                    </label>
                    <input
                      id="setup-home"
                      autoComplete="address-level2"
                      maxLength={48}
                      placeholder="City, State"
                      className={field}
                      value={hometown}
                      onChange={(e) => setHometown(e.target.value)}
                    />
                    <p className="mt-1.5 text-sm text-text-secondary">City and state is plenty.</p>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div role="group" aria-labelledby="setup-look">
                    <p id="setup-look" className={label}>
                      Visual direction
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {THEME_PRESETS.map((p) => (
                        // The swatch colors are the artist's palette (data), not app tokens.
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={preset === p.id}
                          onClick={() => {
                            setPreset(p.id)
                            setAccent('')
                          }}
                          className="rounded-ds-2xl p-3 text-left focus-visible:outline-2 focus-visible:outline-ink"
                          style={{
                            background: p.theme.surface,
                            color: p.theme.text,
                            outline: preset === p.id ? `3px solid ${p.theme.accent}` : undefined,
                            outlineOffset: 2,
                          }}
                        >
                          <span className="flex gap-1.5" aria-hidden>
                            {[p.theme.background, p.theme.accent, p.theme.text].map((color, i) => (
                              <span key={i} className="h-6 w-6 rounded-full border border-ink/25" style={{ background: color }} />
                            ))}
                          </span>
                          <span className="mt-2 block font-ds-display text-xl font-extrabold uppercase leading-none">
                            {p.label}
                          </span>
                          <span className="mt-1 block text-xs" style={{ color: p.theme.textMuted }}>
                            {p.blurb}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="setup-accent" className={label}>
                      Accent color
                    </label>
                    <input
                      id="setup-accent"
                      type="color"
                      className="h-12 w-16 cursor-pointer bg-transparent"
                      value={(accent || palette.theme.accent).toLowerCase()}
                      onChange={(e) => setAccent(e.target.value)}
                    />
                    <p className="mt-1.5 text-sm text-text-secondary">
                      Your highlight color. We pick a readable label color for you.
                    </p>
                  </div>
                  <div>
                    {localCover ? (
                      <>
                        <p className={label}>Circle what must always be seen</p>
                        <PhotoPosition key={localCover} src={localCover} value={focus} onChange={setFocus} />
                        <p className="mt-1.5 text-sm text-text-secondary">
                          Drag it to move it. Pull a side to stretch it around the whole band.
                        </p>
                      </>
                    ) : (
                      <div className="relative aspect-video w-full overflow-hidden rounded-ds-2xl bg-surface-2">
                        <Image src={palette.heroArt} unoptimized fill alt="" className="object-cover" />
                      </div>
                    )}
                    <input
                      ref={fileInput}
                      type="file"
                      className="sr-only"
                      aria-label="Choose a photo"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const photo = e.target.files?.[0] ?? null
                        setFile(photo)
                        setLocalCover(photo ? URL.createObjectURL(photo) : '')
                        setFocus('')
                      }}
                    />
                    <button
                      type="button"
                      className={cx(buttonBaseClass(), 'mt-4 w-full')}
                      onClick={() => fileInput.current?.click()}
                    >
                      <Camera size={18} aria-hidden /> Upload a photo or logo
                    </button>
                  </div>
                </>
              )}

              {step === 2 && (
                <div role="group" aria-labelledby="setup-apple">
                  <p id="setup-apple" className={label}>
                    Apple Music
                  </p>
                  {searching && (
                    <p role="status" className="text-sm text-text-secondary">
                      Looking for you…
                    </p>
                  )}
                  {!searching && !apple.matches.length && (
                    <p className="text-sm text-text-secondary">
                      We didn&apos;t find that name. Paste your Apple Music link below if you have one.
                    </p>
                  )}
                  <div className="space-y-2">
                    {!searching &&
                      apple.matches.map((match) => {
                        const picked = links.apple_music_url === match.url
                        return (
                          <button
                            key={match.id}
                            type="button"
                            aria-pressed={picked}
                            onClick={() =>
                              setLinks((current) => {
                                const next = { ...current }
                                if (picked) delete next.apple_music_url
                                else next.apple_music_url = match.url
                                return next
                              })
                            }
                            className={cx(
                              'flex w-full items-center gap-3 rounded-ds-2xl border p-2 text-left focus-visible:outline-2 focus-visible:outline-ink',
                              picked ? 'border-brand bg-surface-2' : 'border-border-strong'
                            )}
                          >
                            {match.art && (
                              <Image src={match.art} unoptimized alt="" width={48} height={48} className="rounded-ds-lg" />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{match.name}</span>
                              <span className="block truncate text-sm text-text-secondary">{match.detail}</span>
                            </span>
                            <span
                              className={cx(
                                'rounded-full px-3 py-1 text-sm font-semibold',
                                picked ? 'bg-brand text-on-brand' : 'border border-border-strong'
                              )}
                            >
                              {picked ? 'Added' : "That's us"}
                            </span>
                          </button>
                        )
                      })}
                  </div>
                  <label htmlFor="setup-music" className={cx(label, 'mt-6')}>
                    Spotify link
                  </label>
                  <a
                    className={cx(buttonBaseClass('secondary'), 'mb-3')}
                    href={'https://open.spotify.com/search/' + encodeURIComponent(name.trim()) + '/artists'}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Find yourself on Spotify <ExternalLink size={16} aria-hidden />
                  </a>
                  <div className="flex gap-2">
                    <input
                      id="setup-music"
                      inputMode="url"
                      placeholder="open.spotify.com/artist/…"
                      className={field}
                      value={link}
                      onChange={(e) => {
                        setLink(e.target.value)
                        setLinkError('')
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return
                        e.preventDefault()
                        addLink()
                      }}
                    />
                    <button
                      type="button"
                      className={cx(buttonBaseClass(), 'flex-none')}
                      disabled={!link.trim()}
                      onClick={addLink}
                    >
                      Add
                    </button>
                  </div>
                  <p className="mt-1.5 text-sm text-text-secondary">
                    Open your artist page there, tap •••, then Share and Copy link, and paste it here. Other music links work too.
                  </p>
                  {detected && !linkError && (
                    <p className="mt-2 text-sm font-semibold text-brand-text">
                      Looks like {musicServices[detected]}.
                    </p>
                  )}
                  {linkError && (
                    <p role="alert" className="mt-2 text-sm font-semibold">
                      {linkError}
                    </p>
                  )}
                  <ul className="mt-4 space-y-2" aria-label="Your music links">
                    {(Object.entries(links) as [MusicService, string][]).map(([service, url]) => (
                      <li key={service} className="flex items-center gap-3 rounded-full bg-surface-2 py-1 pl-4 pr-1">
                        <span className="font-semibold">{musicServices[service]}</span>
                        <span className="min-w-0 flex-1 truncate text-sm text-text-secondary">{url}</span>
                        <button
                          type="button"
                          aria-label={'Remove ' + musicServices[service]}
                          className="flex h-10 w-10 items-center justify-center rounded-full"
                          onClick={() =>
                            setLinks(Object.fromEntries(Object.entries(links).filter(([key]) => key !== service)))
                          }
                        >
                          <X size={16} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </fieldset>

            {error && (
              <p role="alert" className="mt-4 font-semibold">
                {error}
              </p>
            )}
            {created && error && (
              <button
                type="button"
                className="mt-2 underline underline-offset-2"
                onClick={() => router.push(returnTo || '/bands/' + created + '?edit=1')}
              >
                Continue without photo
              </button>
            )}
          </div>

          <aside className="sticky top-0 hidden h-[calc(100svh-10rem)] flex-col lg:flex" aria-label="Live preview">
            <p className={cx(eyebrow, 'mb-3 text-center text-text-secondary')}>Live preview</p>
            <div className="min-h-0 flex-1">
              <PhonePreview data={previewData} />
            </div>
          </aside>
        </div>

        <footer className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-border bg-page px-4 py-3 lg:px-8">
          <button
            type="button"
            className={cx(buttonBaseClass('secondary'), 'lg:hidden')}
            onClick={() => setPreviewOpen(true)}
          >
            Preview
          </button>
          <span className="flex-1" />
          {current.optional && (
            <button
              type="button"
              disabled={locked}
              className="min-h-12 rounded-full px-4 text-sm font-semibold text-text-secondary"
              onClick={() => (last ? void create(links) : setStep(step + 1))}
            >
              Skip
            </button>
          )}
          <button className={cx(buttonBaseClass(), 'min-h-14 whitespace-nowrap px-6 text-lg lg:px-8 lg:text-xl')} disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : last ? 'Build my page' : 'Continue'}
            <ArrowRight size={20} strokeWidth={2.6} aria-hidden />
          </button>
        </footer>
      </form>

      {previewOpen && (
        <StudioSheet title="Your page" close={() => setPreviewOpen(false)}>
          <div className="h-[70svh]">
            <PhonePreview data={previewData} />
          </div>
        </StudioSheet>
      )}
    </div>
  )
}
