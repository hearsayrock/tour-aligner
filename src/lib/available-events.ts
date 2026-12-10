import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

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
