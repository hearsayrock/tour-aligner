import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Event, EventArtistMembership } from '@/types/database'

// Both clients browse the same public, open bills using the website's UTC calendar date.
export function availableEvents(db: SupabaseClient<Database>, today = new Date()) {
  return db.from('events').select(`
    id, title, slug, event_date, start_time, status, description, artist_need_description,
    attendee_capacity, needed_artist_count, venues(name, slug, location_city, location_state),
    event_genres(genres(id, name)), event_artist_memberships(band_id,status)
  `).eq('is_public', true).eq('is_accepting_artists', true)
    .in('status', ['draft', 'active']).gte('event_date', today.toISOString().slice(0, 10))
    .order('event_date', { ascending: true })
}

export type PublicEvent = Pick<Event, 'id' | 'title' | 'slug' | 'event_date' | 'start_time' | 'status' |
  'description' | 'artist_need_description' | 'attendee_capacity' | 'needed_artist_count'> & {
  venues: {
    name: string
    slug: string
    location_city: string
    location_state: string
  } | null
  event_genres: Array<{ genres: { id: string; name: string } | null }> | null
  event_artist_memberships: Array<Pick<EventArtistMembership, 'status'>> | null
}

export function eventMatchesSearch(event: PublicEvent, rawSearch: string) {
  const search = rawSearch.trim().toLowerCase()
  if (!search) return true
  const genres = (event.event_genres ?? []).map((entry) => entry.genres?.name ?? '').join(' ')
  const haystack = [
    event.title,
    event.description,
    event.artist_need_description,
    event.venues?.name,
    event.venues?.location_city,
    event.venues?.location_state,
    genres,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return haystack.includes(search)
}
