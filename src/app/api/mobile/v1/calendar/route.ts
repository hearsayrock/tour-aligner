import { buildArtistEventActivity, buildVenueEventActivity } from '@/lib/calendar-activity'
import { mobileResponse, selectedContext } from '@/lib/mobile-api'
import { getVenueCalendarRange } from '@/lib/venue-calendar'

const fields = 'id,title,slug,event_date,status,is_accepting_artists,needed_artist_count' as const

export function GET(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const { rangeStart, rangeEnd } = getVenueCalendarRange(new Date().toISOString().slice(0, 10))
    if (identity.kind === 'venue') {
      const { data, error } = await supabase.from('events')
        .select(`${fields},event_artist_memberships(status)`).eq('venue_id', identity.id)
        .gte('event_date', rangeStart).lte('event_date', rangeEnd).order('event_date').order('title')
      if (error) throw error
      return { events: data.map(event => ({
        date: event.event_date, ...buildVenueEventActivity({ ...event, venues: { name: identity.name } }),
      })) }
    }
    const { data, error } = await supabase.from('event_artist_memberships')
      .select(`status,events!inner(${fields},venues(name))`)
      .eq('band_id', identity.id).neq('status', 'removed')
      .gte('events.event_date', rangeStart).lte('events.event_date', rangeEnd)
    if (error) throw error
    const events = data.flatMap(row => {
      const event = Array.isArray(row.events) ? row.events[0] : row.events
      if (!event) return []
      const venues = Array.isArray(event.venues) ? event.venues[0] : event.venues
      return [{ date: event.event_date, ...buildArtistEventActivity({ event: { ...event, venues }, membershipStatus: row.status }) }]
    }).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
    return { events }
  })
}
