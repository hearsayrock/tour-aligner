import { buildArtistEventActivity, buildVenueEventActivity } from '@/lib/calendar-activity'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import { eventPaths } from '@/lib/event-paths'
import { parseIsoDate } from '@/lib/venue-event-create'
import { buildVenueCalendarMonths, getVenueCalendarRange } from '@/lib/venue-calendar'

const fields = 'id,title,slug,event_date,status,is_accepting_artists,needed_artist_count' as const

export function GET(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const range = getVenueCalendarRange(new Date().toISOString().slice(0, 10))
    const { rangeStart, rangeEnd, todayIso } = range
    const months = buildVenueCalendarMonths({ todayIso, bookingDates: [], bookings: [] })
      .map(({ label, cells }) => ({ label, first: cells.find(day => day.inCurrentMonth)!.date, days: cells.map(day => day.date) }))
    if (identity.kind === 'venue') {
      const [shows, blocks, bookings] = await Promise.all([supabase.from('events')
        .select(`${fields},event_artist_memberships(status)`).eq('venue_id', identity.id)
        .gte('event_date', rangeStart).lte('event_date', rangeEnd).order('event_date').order('title'),
        supabase.from('venue_unavailable_dates').select('id,unavailable_date,reason').eq('venue_id', identity.id)
          .gte('unavailable_date', rangeStart).lte('unavailable_date', rangeEnd).order('unavailable_date'),
        supabase.from('bookings').select('show_date').eq('venue_id', identity.id)
          .in('status', ['confirmed', 'cancellation_requested']).gte('show_date', rangeStart).lte('show_date', rangeEnd),
      ])
      if (shows.error) throw shows.error
      if (blocks.error) throw blocks.error
      if (bookings.error) throw bookings.error
      return { ...range, months, bookedDates: [...new Set(bookings.data.map(row => row.show_date))],
        blocks: blocks.data, events: shows.data.map(event => ({
        eventId: event.id, date: event.event_date, ...buildVenueEventActivity({ ...event, venues: { name: identity.name } }),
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
      return [{ eventId: event.id, date: event.event_date, ...buildArtistEventActivity({ event: { ...event, venues }, membershipStatus: row.status }) }]
    }).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
    return { ...range, months, events }
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity, userId } = await selectedContext(request)
    if (identity.kind !== 'venue') throw new MobileError(403, 'Choose a venue to update availability.')
    const { date, reason } = await requestObject(request)
    const { rangeStart, rangeEnd } = getVenueCalendarRange(new Date().toISOString().slice(0, 10))
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !parseIsoDate(date)
      || date < rangeStart || date > rangeEnd || typeof reason !== 'string')
      throw new MobileError(400, 'Choose a date on the calendar.')
    const { error } = await supabase.from('venue_unavailable_dates').upsert({
      venue_id: identity.id, unavailable_date: date, created_by_user_id: userId, reason: reason.trim() || null,
    }, { onConflict: 'venue_id,unavailable_date', ignoreDuplicates: true })
    if (error?.code === 'P0001') throw new MobileError(409, error.message)
    if (error) throw error
    eventPaths()
    return { saved: true }
  })
}

export function DELETE(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    if (identity.kind !== 'venue') throw new MobileError(403, 'Choose a venue to update availability.')
    const { id, date } = await requestObject(request)
    if (typeof id !== 'string' || !uuid.test(id) || typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !parseIsoDate(date)) throw new MobileError(400, 'Choose an unavailable date.')
    const { data, error } = await supabase.from('venue_unavailable_dates').delete()
      .eq('venue_id', identity.id).eq('id', id).eq('unavailable_date', date).select('id')
    if (error) throw error
    if (!data.length) {
      const current = await supabase.from('venue_unavailable_dates').select('id')
        .eq('venue_id', identity.id).eq('unavailable_date', date).maybeSingle()
      if (current.error) throw current.error
      if (current.data) throw new MobileError(409, 'Availability changed. Refresh the calendar and try again.')
    }
    eventPaths()
    return { saved: true }
  })
}
