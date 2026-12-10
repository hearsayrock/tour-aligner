import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export function submitEventApplication(db: SupabaseClient<Database>, eventId: string, bandId: string, note: string) {
  return db.rpc('submit_event_application', {
    p_event_id: eventId, p_band_id: bandId, p_note: note.trim(),
  }).single()
}

export function reviewEventApplication(db: SupabaseClient<Database>, eventId: string, venueId: string,
  membershipId: string, response: 'accepted' | 'declined', note?: string) {
  return db.rpc('review_event_application', {
    p_event_id: eventId, p_venue_id: venueId, p_membership_id: membershipId, p_response: response, p_note: note?.trim(),
  })
}
