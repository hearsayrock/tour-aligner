import type { Event } from '../types/database'

type DetailChanges = { fields?: Record<string, string>; genres?: string[] }

export type GenreOption = { id: string; name: string }
export type EventFields = {
  title: string
  description: string
  event_date: string
  start_time: string
  attendee_capacity: string
  needed_artist_count: string
  artist_need_description: string
}
export type EventForm = { fields: EventFields; genres: string[] }
export type EventEditor = EventForm & {
  revision: number; updatedAt: string; isPublic: boolean; status: Event['status']
}
export type ManagedEventList = {
  genres: GenreOption[]
  capacity: number | null
  events: Pick<Event, 'id' | 'title' | 'event_date' | 'is_public'>[]
}
export type AvailableEvent = Pick<Event, 'id' | 'title' | 'description' | 'event_date' | 'start_time' |
  'artist_need_description' | 'attendee_capacity' | 'needed_artist_count'> & {
    venue: string; genres: string[]; membershipLabel: string | null
  }

export function managesEvent(profile: { kind: string; id?: string }, venueId: string) {
  return profile.kind === 'venue' && profile.id === venueId
}

export function editorFromEvent(
  event: Pick<Event, keyof EventFields | 'is_public' | 'updated_at' | 'status'>, genres: string[], changes: DetailChanges, revision: number
): EventEditor {
  const fields = {
    title: event.title, description: event.description, event_date: event.event_date,
    start_time: event.start_time, attendee_capacity: String(event.attendee_capacity),
    needed_artist_count: String(event.needed_artist_count), artist_need_description: event.artist_need_description,
  }
  for (const key of Object.keys(fields) as (keyof EventFields)[])
    fields[key] = changes.fields?.[key] ?? fields[key] ?? ''
  fields.start_time = fields.start_time.slice(0, 5)
  return { fields, genres: changes.genres ?? genres, revision, updatedAt: event.updated_at,
    isPublic: event.is_public, status: event.status }
}

// Keep other Studio edits (including appearance) and only change fields edited on this phone.
export function mergeEventEdits<T extends DetailChanges>(changes: T, previous: EventForm, next: EventForm, publish: boolean): T & DetailChanges {
  const fields = { ...changes.fields }
  for (const key of Object.keys(previous.fields) as (keyof EventFields)[]) {
    if (previous.fields[key] !== next.fields[key]) fields[key] = next.fields[key]
  }
  if (publish) fields.is_public = 'true'
  const genresChanged = previous.genres.length !== next.genres.length || next.genres.some(id => !previous.genres.includes(id))
  return { ...changes, fields, ...(genresChanged && { genres: next.genres }) }
}
