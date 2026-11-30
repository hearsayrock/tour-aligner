'use client'
/**
 * FLUTTER HANDOFF: ArtistFields
 * Widget: StatefulWidget (body of the editor bottom sheet; one form per panel)
 * Tokens: --ta-accent, --ta-on-accent, --ta-muted, --ta-surface-alt, --tads-radius-full,
 *   --tads-radius-2xl, --tads-space-*
 */
import { useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { buttonBaseClass, cx } from '@/components/ui/primitives'
import { artistTypes, type StudioDoc } from '@/lib/studio/model'
import { chip, field, label } from './fieldStyles'

export const artistPanels: Record<string, string> = {
  Tagline: 'Tagline',
  Description: 'Description',
  Story: 'Your story',
  Members: 'Band members',
  Identity: 'About you',
  Genres: 'Sound',
  Details: 'Details',
}

const taglines = [
  'Loud, fast and slightly out of tune',
  'Songs for the long drive home',
  'Three chords and a van',
  'Small band, big amps',
]
const exampleDescription =
  'We started in a garage and never really left. Expect short songs, loud amps and a set that ends before you check your phone.'
const radii = ['local', 'regional', 'national', 'international']
const setLengths = ['20', '30', '45', '60']
const maxGenres = 5

const area = cx(field, 'h-auto rounded-ds-2xl py-3')
const example =
  'inline-flex min-h-9 items-center rounded-full border border-dashed border-border-strong px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

function Field({
  title,
  id,
  hint,
  children,
}: {
  title: string
  id?: string
  hint?: string
  children: ReactNode
}) {
  const Title = id ? 'label' : 'p'
  return (
    <div>
      <Title className={label} htmlFor={id}>
        {title}
      </Title>
      {children}
      {hint && <p className="mt-1.5 text-sm text-text-secondary">{hint}</p>}
    </div>
  )
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        chip,
        selected
          ? 'border-(--ta-accent) bg-(--ta-accent) text-(--ta-on-accent)'
          : 'border-border-strong text-ink',
      )}
    >
      {children}
    </button>
  )
}

export function ArtistFields({
  panel,
  doc,
  genres,
  change,
}: {
  panel: string
  doc: StudioDoc
  genres: { id: string; name: string }[]
  change: (fn: (d: StudioDoc) => StudioDoc) => void
}) {
  const [member, setMember] = useState('')
  const f = doc.fields
  const set = (key: string, value: string) => change((d) => ({ ...d, fields: { ...d.fields, [key]: value } }))
  const members = f.members ? f.members.split('\n') : []
  const setMembers = (next: string[]) => set('members', next.join('\n'))
  function addMember() {
    if (!member.trim()) return
    setMembers([...members.filter((name) => name.trim()), member.trim()])
    setMember('')
  }

  const hometown = (
    <div className="grid grid-cols-[1fr_6rem] gap-2">
      <Field title="City" id="artist-city">
        <input
          id="artist-city"
          className={field}
          autoComplete="off"
          placeholder="Salt Lake City"
          value={f.location_city ?? ''}
          onChange={(e) => set('location_city', e.target.value)}
        />
      </Field>
      <Field title="State" id="artist-state">
        <input
          id="artist-state"
          className={field}
          autoComplete="off"
          placeholder="UT"
          value={f.location_state ?? ''}
          onChange={(e) => set('location_state', e.target.value)}
        />
      </Field>
    </div>
  )
  const sound = (
    <div role="group" aria-label="Sound">
      <Field title="Sound" hint={`Pick up to ${maxGenres}. ${doc.genres.length} chosen.`}>
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => {
            const selected = doc.genres.includes(genre.id)
            return (
              <Chip
                key={genre.id}
                selected={selected}
                onClick={() =>
                  change((d) => ({
                    ...d,
                    genres: selected
                      ? d.genres.filter((id) => id !== genre.id)
                      : d.genres.length < maxGenres
                        ? [...d.genres, genre.id]
                        : d.genres,
                  }))
                }
              >
                {genre.name}
              </Chip>
            )
          })}
        </div>
      </Field>
    </div>
  )

  return (
    <div className="space-y-5">
      {panel === 'Tagline' && (
        <Field title="Tagline" id="artist-tagline" hint="One line that sounds like you.">
          <input
            id="artist-tagline"
            className={field}
            autoFocus
            maxLength={60}
            value={f.tagline ?? ''}
            onChange={(e) => set('tagline', e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Examples">
            {taglines.map((text) => (
              <button key={text} type="button" className={example} onClick={() => set('tagline', text)}>
                {text}
              </button>
            ))}
          </div>
        </Field>
      )}
      {panel === 'Description' && (
        <Field
          title="Short description"
          id="artist-description"
          hint={`${(f.description ?? '').length}/280. Tell venues what makes you different.`}
        >
          <textarea
            id="artist-description"
            className={area}
            autoFocus
            rows={5}
            maxLength={280}
            placeholder="Two or three sentences is plenty."
            value={f.description ?? ''}
            onChange={(e) => set('description', e.target.value)}
          />
          {!f.description?.trim() && (
            <button
              type="button"
              className={cx(example, 'mt-3')}
              onClick={() => set('description', exampleDescription)}
            >
              Use an example to start
            </button>
          )}
        </Field>
      )}
      {panel === 'Story' && (
        <Field
          title="Your story"
          id="artist-story"
          hint="Optional. Where you started, what a show feels like, the weird stuff."
        >
          <textarea
            id="artist-story"
            className={area}
            autoFocus
            rows={10}
            maxLength={30000}
            placeholder="We started in a garage with one amp and a very loud opinion…"
            value={doc.look.story ?? ''}
            onChange={(e) => change((d) => ({ ...d, look: { ...d.look, story: e.target.value } }))}
          />
        </Field>
      )}
      {panel === 'Members' && (
        <>
          <Field title="Who's on stage?" id="artist-member" hint="Add a role with a dash: Sam - Drums.">
            <div className="flex gap-2">
              <input
                id="artist-member"
                className={field}
                autoComplete="off"
                placeholder="Name"
                value={member}
                onChange={(e) => setMember(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addMember()
                  }
                }}
              />
              <button
                type="button"
                className={buttonBaseClass()}
                disabled={!member.trim()}
                onClick={addMember}
              >
                Add
              </button>
            </div>
          </Field>
          {members.length > 0 && (
            <ul className="space-y-2" aria-label="Band members">
              {members.map((name, i) => (
                <li key={i} className="flex items-center gap-2 rounded-ds-2xl bg-surface-2 p-2 pl-4">
                  <input
                    aria-label={'Member ' + (i + 1)}
                    className="h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink"
                    value={name}
                    onChange={(e) => setMembers(members.map((m, n) => (n === i ? e.target.value : m)))}
                  />
                  <button
                    type="button"
                    aria-label={'Remove ' + name}
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-full"
                    onClick={() => setMembers(members.filter((_, n) => n !== i))}
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {panel === 'Identity' && (
        <>
          <div role="group" aria-label="What are you?">
            <Field title="What are you?">
              <div className="flex flex-wrap gap-2">
                {Object.entries(artistTypes).map(([value, text]) => (
                  <Chip
                    key={value}
                    selected={f.artist_type === value}
                    onClick={() => set('artist_type', value)}
                  >
                    {text}
                  </Chip>
                ))}
              </div>
            </Field>
          </div>
          {hometown}
          {sound}
        </>
      )}
      {(panel === 'Details' || panel === 'Genres') && (
        <>
          {panel === 'Genres' && sound}
          {hometown}
          <div role="group" aria-label="Touring range">
            <Field title="Touring range" hint="How far you will travel for a show.">
              <div className="flex flex-wrap gap-2">
                {radii.map((value) => (
                  <Chip
                    key={value}
                    selected={f.touring_radius === value}
                    onClick={() => set('touring_radius', f.touring_radius === value ? '' : value)}
                  >
                    {value[0].toUpperCase() + value.slice(1)}
                  </Chip>
                ))}
              </div>
            </Field>
          </div>
          <Field title="Set length (minutes)" id="artist-set" hint="Venues use this to plan the bill.">
            <input
              id="artist-set"
              className={field}
              inputMode="numeric"
              maxLength={3}
              value={f.set_length_min ?? ''}
              onChange={(e) => set('set_length_min', e.target.value.replace(/\D/g, ''))}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {setLengths.map((value) => (
                <Chip
                  key={value}
                  selected={f.set_length_min === value}
                  onClick={() => set('set_length_min', value)}
                >
                  {value} min
                </Chip>
              ))}
            </div>
          </Field>
          {panel === 'Details' && sound}
        </>
      )}
    </div>
  )
}
