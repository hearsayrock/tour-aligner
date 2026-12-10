import { eventIsAvailable, getEventProfileAccess, MEMBERSHIP_STATUS_LABELS } from '@/lib/events'
import { MobileError, mobileResponse, selectedContext, uuid } from '@/lib/mobile-api'
import type { ShowOverview } from '@/lib/mobile-discovery'

export function GET(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const id = new URL(request.url).searchParams.get('eventId') ?? ''
    if (!uuid.test(id)) throw new MobileError(400, 'Choose an event.')
    const { data: event, error } = await supabase.from('events')
      .select('id,title,slug,description,event_date,start_time,venue_id,attendee_capacity,artist_need_description,status,is_public,is_accepting_artists,lineup_published,venues(name,location_city,location_state),event_genres(genres(name)),event_artist_memberships(band_id,status)')
      .eq('id', id).maybeSingle()
    if (error) throw error
    if (!event) throw new MobileError(404, 'This event is unavailable.')
    const { viewerMembership, canViewBackstage } = getEventProfileAccess(identity, event.venue_id, event.event_artist_memberships)
    const backstage = canViewBackstage ? 'room' : viewerMembership?.status === 'invited' ? 'invitation' : null
    if (!event.is_public && !backstage) throw new MobileError(404, 'This event is unavailable.')

    let lineup: string[] | null = null
    if (event.lineup_published) {
      if (event.is_public) {
        const result = await supabase.rpc('get_public_event_lineup', { p_event_id: id })
        if (result.error) throw result.error
        lineup = result.data.map(row => row.artist_name)
      } else {
        const result = await supabase.from('event_artist_memberships').select('bands(name)')
          .eq('event_id', id).in('status', ['accepted', 'removal_requested'])
        if (result.error) throw result.error
        lineup = result.data.flatMap(row => [row.bands].flatMap(value => value ?? []).map(band => band.name))
      }
    }
    const venue = [event.venues].flat()[0]
    return {
      id, title: event.title, date: event.event_date, startTime: event.start_time, status: event.status,
      venueName: venue?.name ?? 'Unknown venue', location: [venue?.location_city, venue?.location_state].filter(Boolean).join(', '),
      description: event.description, capacity: event.attendee_capacity, genres: event.event_genres.flatMap(row => [row.genres].flatMap(value => value ?? []).map(genre => genre.name)),
      artistNeed: eventIsAvailable(event) || viewerMembership || (identity.kind === 'venue' && event.is_accepting_artists && ['draft', 'active'].includes(event.status))
        ? event.artist_need_description : null,
      membership: viewerMembership ? MEMBERSHIP_STATUS_LABELS[viewerMembership.status] : null,
      backstage, lineup, canApply: identity.kind === 'band' && !viewerMembership && eventIsAvailable(event),
      publicSlug: event.is_public ? event.slug : null,
    } satisfies ShowOverview
  })
}
