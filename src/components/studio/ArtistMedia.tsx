'use client'
/**
 * FLUTTER HANDOFF: ArtistMedia (ArtistMusicFields, ArtistShowsFields, ArtistSections)
 * Widget: StatefulWidget, bodies of the editor bottom sheet
 * Tokens: --ta-accent, --ta-on-accent, --ta-muted, --ta-surface-alt, --tads-danger,
 *   --tads-radius-xl, --tads-radius-2xl, --tads-radius-full, --tads-space-*
 */
import { useState, type ReactNode } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { buttonBaseClass, cx } from '@/components/ui/primitives'
import {
  createProfilePageBlock,
  PROFILE_PAGE_BLOCK_REGISTRY,
  videoEmbedUrl,
  type CustomBlockContent,
  type VideoBlockContent,
} from '@/components/profile-page/blocks/profile-page-blocks'
import {
  musicServiceKeys,
  musicServices,
  spotifyEmbed,
  urlValue,
  type ArtistSong,
  type MusicService,
  type Show,
  type StudioDoc,
} from '@/lib/studio/model'
import { listeningLinks, readMusicLink, songEmbed, spotifyLinkFromPaste } from '@/lib/studio/songs'
import { eyebrow, field, label } from './fieldStyles'

type Change = (fn: (d: StudioDoc) => StudioDoc) => void
const muted = 'text-sm text-text-secondary'
const card = 'flex items-center gap-3 rounded-ds-2xl bg-surface-2 p-3 pl-4'
const icon =
  'flex h-10 w-10 flex-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ink'
const area = cx(field, 'h-auto rounded-ds-2xl py-3')
const outline = cx(buttonBaseClass('secondary'), 'artist-outline')

/** A trash can that asks once before it removes anything. */
function Remove({ name, onRemove }: { name: string; onRemove: () => void }) {
  const [asking, setAsking] = useState(false)
  return asking ? (
    <button
      type="button"
      autoFocus
      className={buttonBaseClass('danger')}
      onBlur={() => setAsking(false)}
      onClick={onRemove}
    >
      Remove?
    </button>
  ) : (
    <button type="button" className={icon} aria-label={'Remove ' + name} onClick={() => setAsking(true)}>
      <Trash2 size={18} aria-hidden />
    </button>
  )
}

function Row({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return (
    <li className={card}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {detail && <span className={cx(muted, 'block truncate')}>{detail}</span>}
      </span>
      {children}
    </li>
  )
}

/** One box, one button: paste a link and add it. */
function Paste({
  id,
  title,
  placeholder,
  hint,
  add,
}: {
  id: string
  title: string
  placeholder: string
  hint?: string
  /** Returns what is wrong with the link, or '' once it is added. */
  add: (value: string) => string
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  function submit() {
    if (!value.trim()) return
    const issue = add(value)
    setError(issue)
    if (!issue) setValue('')
  }
  return (
    <div>
      <label htmlFor={id} className={label}>
        {title}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className={field}
          inputMode="url"
          autoCapitalize="none"
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
        />
        <button type="button" className={buttonBaseClass()} disabled={!value.trim()} onClick={submit}>
          Add
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-semibold">
          {error}
        </p>
      ) : (
        hint && <p className={cx(muted, 'mt-1.5')}>{hint}</p>
      )}
    </div>
  )
}

/** Entries the editor made from a profile link, which leave with that link. */
const fromLink = (song: ArtistSong, service: MusicService, url: string) =>
  !!url && song.links[service] === url && Object.values(song.links).filter(Boolean).length === 1

function setMusicLink(d: StudioDoc, service: MusicService, url: string): StudioDoc {
  const old = d.fields[service]
  const gone = (d.look.songs ?? []).filter((song) => fromLink(song, service, old)).map((song) => song.id)
  const songs = (d.look.songs ?? []).filter((song) => !gone.includes(song.id))
  let featured = d.look.featuredMusic?.filter((id) => !gone.includes(id))
  const fields = { ...d.fields, [service]: url }
  if (service === 'spotify_url') fields.featured_track_url = url && spotifyEmbed(url) ? url : ''
  // Pages that already choose their player items need the new link added to that list.
  if (url && featured) {
    const song: ArtistSong = {
      id: crypto.randomUUID(),
      title: musicServices[service],
      links: { [service]: url },
      ...(service === 'spotify_url' && !url.includes('/track/') && { kind: 'spotify-embed' }),
    }
    if (songEmbed(song, service)) {
      songs.push(song)
      featured = [...featured, song.id]
    }
  }
  return {
    ...d,
    fields,
    look: {
      ...d.look,
      songs,
      ...(featured && { featuredMusic: featured }),
      ...(url && { musicSource: service }),
    },
  }
}

export function ArtistMusicFields({ doc, change }: { doc: StudioDoc; change: Change }) {
  const links = musicServiceKeys.filter((key) => doc.fields[key])
  const songs = (doc.look.songs ?? []).filter(
    (song) => !links.some((key) => fromLink(song, key, doc.fields[key])),
  )
  const videos = doc.blocks.filter((b) => b.blockType === 'video')

  return (
    <div className="space-y-5">
      <Paste
        id="artist-music"
        title="Paste a music link"
        placeholder="open.spotify.com/artist/…"
        hint="Spotify, Apple Music, Bandcamp, SoundCloud or YouTube. One is plenty."
        add={(value) => {
          const found = readMusicLink(spotifyLinkFromPaste(value))
          if (!found)
            return "That doesn't look like a link. Paste the full address, like open.spotify.com/artist/…"
          if (!found.service)
            return "That isn't a music link. Try Spotify, Apple Music, Bandcamp, SoundCloud or YouTube."
          change((d) => setMusicLink(d, found.service!, found.url))
          return ''
        }}
      />
      {links.length > 0 && (
        <ul className="space-y-2" aria-label="Your music links">
          {links.map((key) => (
            <Row key={key} title={musicServices[key]} detail={doc.fields[key]}>
              <Remove name={musicServices[key]} onRemove={() => change((d) => setMusicLink(d, key, ''))} />
            </Row>
          ))}
        </ul>
      )}
      {songs.length > 0 && (
        <div>
          <p className={label}>Songs you added</p>
          <ul className="space-y-2">
            {songs.map((song) => (
              <Row
                key={song.id}
                title={song.title || 'Untitled'}
                detail={listeningLinks(song)
                  .map((l) => l.label)
                  .join(' · ')}
              >
                <Remove
                  name={song.title || 'song'}
                  onRemove={() =>
                    change((d) => ({
                      ...d,
                      look: {
                        ...d.look,
                        songs: d.look.songs?.filter((s) => s.id !== song.id),
                        featuredMusic: d.look.featuredMusic?.filter((id) => id !== song.id),
                      },
                    }))
                  }
                />
              </Row>
            ))}
          </ul>
        </div>
      )}
      <Paste
        id="artist-video"
        title="Add a video (optional)"
        placeholder="youtube.com/watch?v=…"
        add={(value) => {
          const text = value.trim()
          const url = urlValue(/^https?:\/\//i.test(text) ? text : 'https://' + text)
          if (!url || !videoEmbedUrl(url)) return 'Paste a YouTube or Vimeo link.'
          const block = createProfilePageBlock('video')
          block.content = { ...(block.content as VideoBlockContent), heading: 'Video', url }
          change((d) => ({ ...d, blocks: [...d.blocks, block] }))
          return ''
        }}
      />
      {videos.length > 0 && (
        <ul className="space-y-2" aria-label="Your videos">
          {videos.map((b) => {
            const content = b.content as VideoBlockContent
            return (
              <Row key={b.id} title={content.heading} detail={content.url || 'No link yet'}>
                <Remove
                  name={content.heading}
                  onRemove={() => change((d) => ({ ...d, blocks: d.blocks.filter((x) => x.id !== b.id) }))}
                />
              </Row>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const blank: Show = { id: '', date: '', venue: '', city: '', state: '', url: '' }

export function ArtistShowsFields({ doc, change }: { doc: StudioDoc; change: Change }) {
  // null shows the list; otherwise this is the show being added or edited.
  const [form, setForm] = useState<Show | null>(doc.shows.length ? null : blank)
  const [badLink, setBadLink] = useState(false)
  const today = new Date().toISOString().slice(0, 10)
  const sorted = [...doc.shows].sort((a, b) => a.date.localeCompare(b.date))
  const groups: [string, Show[]][] = [
    ['Upcoming', sorted.filter((s) => s.date >= today)],
    ['Past', sorted.filter((s) => s.date < today).reverse()],
  ]

  function save() {
    if (!form || !form.date || !form.venue.trim()) return
    const text = form.url.trim()
    const url = text ? urlValue(/^https?:\/\//i.test(text) ? text : 'https://' + text) : ''
    if (text && !url) return setBadLink(true)
    const show = { ...form, url, venue: form.venue.trim(), id: form.id || crypto.randomUUID() }
    change((d) => ({
      ...d,
      shows: form.id ? d.shows.map((s) => (s.id === form.id ? show : s)) : [...d.shows, show],
    }))
    setForm(null)
  }

  if (form) {
    const input = (key: keyof Show, title: string, placeholder = '', type = 'text') => (
      <div>
        <label htmlFor={'show-' + key} className={label}>
          {title}
        </label>
        <input
          id={'show-' + key}
          type={type}
          className={field}
          placeholder={placeholder}
          autoComplete="off"
          value={form[key]}
          onChange={(e) => {
            setBadLink(false)
            setForm({ ...form, [key]: e.target.value })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              save()
            }
          }}
        />
      </div>
    )
    return (
      <div className="artist-show-form space-y-5">
        <p className={muted}>
          Playing somewhere that didn&apos;t come through TourAligner? Add it here and it shows on your page.
        </p>
        {input('date', 'Date', '', 'date')}
        {input('venue', 'Venue', 'The Beehive')}
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          {input('city', 'City', 'Salt Lake City')}
          {input('state', 'State', 'UT')}
        </div>
        {input('url', 'Ticket link (optional)', 'tickets.example.com/your-show')}
        {badLink && (
          <p role="alert" className="text-sm font-semibold">
            That doesn&apos;t look like a link. Try pasting it again.
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            className={cx(buttonBaseClass(), 'flex-1')}
            disabled={!form.date || !form.venue.trim()}
            onClick={save}
          >
            {form.id ? 'Save show' : 'Add show'}
          </button>
          {doc.shows.length > 0 && (
            <button type="button" className={outline} onClick={() => setForm(null)}>
              Cancel
            </button>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-5">
      <button type="button" className={cx(buttonBaseClass(), 'w-full')} onClick={() => setForm(blank)}>
        <Plus size={18} aria-hidden /> Add a show
      </button>
      {groups.map(
        ([title, shows]) =>
          shows.length > 0 && (
            <div key={title}>
              <p className={cx(eyebrow, 'mb-2 text-text-secondary')}>{title}</p>
              <ul className="space-y-2">
                {shows.map((show) => (
                  <Row
                    key={show.id}
                    title={show.venue}
                    detail={[
                      new Date(show.date + 'T12:00').toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      }),
                      show.city,
                      show.state,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    <button
                      type="button"
                      className={icon}
                      aria-label={'Edit ' + show.venue}
                      onClick={() => setForm(show)}
                    >
                      <Pencil size={16} aria-hidden />
                    </button>
                    <Remove
                      name={show.venue}
                      onRemove={() =>
                        change((d) => ({ ...d, shows: d.shows.filter((s) => s.id !== show.id) }))
                      }
                    />
                  </Row>
                ))}
              </ul>
            </div>
          ),
      )}
    </div>
  )
}

/** A title and some text. Older quotes and buttons stay on the page and can only be removed. */
export function ArtistSections({ doc, change }: { doc: StudioDoc; change: Change }) {
  const blocks = doc.blocks.filter((b) => b.blockType !== 'gallery' && b.blockType !== 'video')
  const remove = (id: string) => change((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) }))
  function write(id: string, part: Partial<CustomBlockContent>) {
    change((d) => ({
      ...d,
      blocks: d.blocks.map((b) =>
        b.id === id ? { ...b, content: { ...(b.content as CustomBlockContent), ...part } } : b,
      ),
    }))
  }
  return (
    <div className="space-y-4">
      <p className={muted}>Add your own blocks of text on About: press quotes, thanks, anything.</p>
      <ul className="space-y-3">
        {blocks.map((b) => {
          if (b.blockType !== 'custom') {
            const name = PROFILE_PAGE_BLOCK_REGISTRY.find((r) => r.type === b.blockType)?.label ?? 'Section'
            return (
              <Row key={b.id} title={name}>
                <Remove name={name} onRemove={() => remove(b.id)} />
              </Row>
            )
          }
          const content = b.content as CustomBlockContent
          const heading = content.heading === 'Custom section' ? '' : content.heading
          return (
            <li key={b.id} className="space-y-2 rounded-ds-2xl bg-surface-2 p-3">
              <div className="flex gap-2">
                <input
                  aria-label="Section title"
                  className={field}
                  maxLength={160}
                  placeholder="Section title"
                  value={heading}
                  onChange={(e) => write(b.id, { heading: e.target.value })}
                />
                <Remove name={heading || 'section'} onRemove={() => remove(b.id)} />
              </div>
              <textarea
                aria-label="Section text"
                className={area}
                rows={3}
                maxLength={5000}
                placeholder="Say your thing…"
                value={content.body}
                onChange={(e) => write(b.id, { body: e.target.value })}
              />
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className={cx(outline, 'w-full')}
        onClick={() => {
          const block = createProfilePageBlock('custom')
          block.content = { ...(block.content as CustomBlockContent), heading: '' }
          change((d) => ({ ...d, blocks: [...d.blocks, block] }))
        }}
      >
        <Plus size={18} aria-hidden /> Add a section
      </button>
    </div>
  )
}
