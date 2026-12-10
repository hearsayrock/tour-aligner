import { revalidatePath } from 'next/cache'
import { availableEvents } from '@/lib/available-events'
import { MEMBERSHIP_STATUS_LABELS } from '@/lib/events'
import { editorFromEvent, managesEvent, mergeEventEdits, type EventForm } from '@/lib/event-editor'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import { loadDraft } from '@/lib/studio/server'
import { writeStudioDraft } from '@/lib/studio/write'
import { createVenueEvent, parseIsoDate } from '@/lib/venue-event-create'

type Context = Awaited<ReturnType<typeof selectedContext>>

function requireVenue(context: Context) {
  if (context.identity.kind !== 'venue') throw new MobileError(403, 'Choose a venue you manage.')
  return context.identity.id
}

async function ownerEditor(context: Context, eventId: string) {
  const venueId = requireVenue(context)
  if (!uuid.test(eventId)) throw new MobileError(400, 'Choose an event.')
  const { data: event, error } = await context.supabase.from('events')
    .select('updated_at,status,venue_id,title,description,event_date,start_time,attendee_capacity,needed_artist_count,artist_need_description,is_public,event_genres(genre_id)')
    .eq('id', eventId).eq('venue_id', venueId).maybeSingle()
  if (error) throw error
  if (!event || !managesEvent(context.identity, event.venue_id)) throw new MobileError(403, 'Switch to the venue that manages this event.')
  const draft = await loadDraft('event', eventId, context.supabase)
  return { draft, editor: editorFromEvent(event, event.event_genres.map(row => row.genre_id), draft.changes, draft.revision) }
}

function eventForm(body: Record<string, unknown>): EventForm {
  const fields = body.fields as EventForm['fields'] | null
  const genres = body.genres
  if (!fields || !['title', 'description', 'event_date', 'start_time', 'artist_need_description',
    'attendee_capacity', 'needed_artist_count'].every(key => typeof fields[key as keyof typeof fields] === 'string') ||
    !Array.isArray(genres) || !genres.every(id => typeof id === 'string' && uuid.test(id)))
    throw new MobileError(400, 'Check the event fields and genres.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.event_date) || !parseIsoDate(fields.event_date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.start_time))
    throw new MobileError(400, 'Enter a valid event date and start time.')
  return { fields, genres: [...new Set<string>(genres)] }
}

// The hand-maintained database types omit PostgREST to-one relationship metadata.
function related<T>(value: T | T[] | null) {
  return Array.isArray(value) ? value[0] : value
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const db = context.supabase
    const params = new URL(request.url).searchParams
    if (params.get('view') === 'available') {
      const { data, error } = await availableEvents(db)
      if (error) throw error
      return { events: data.map(event => {
        const membership = context.identity.kind === 'band'
          ? event.event_artist_memberships.find(member => member.band_id === context.identity.id) : undefined
        return {
          id: event.id, title: event.title, event_date: event.event_date, start_time: event.start_time,
          description: event.description, attendee_capacity: event.attendee_capacity,
          needed_artist_count: event.needed_artist_count, artist_need_description: event.artist_need_description,
          venue: related(event.venues)?.name ?? 'Unknown venue',
          membershipLabel: membership ? MEMBERSHIP_STATUS_LABELS[membership.status] : null,
          genres: event.event_genres.flatMap(row => related(row.genres)?.name ?? []),
        }
      }) }
    }
    const venueId = requireVenue(context)
    const eventId = params.get('eventId')
    if (eventId !== null) return (await ownerEditor(context, eventId)).editor
    const [genres, events, venue] = await Promise.all([
      db.from('genres').select('id,name').order('name'),
      db.from('events').select('id,title,event_date,is_public').eq('venue_id', venueId).order('event_date', { ascending: false }),
      db.from('venues').select('capacity').eq('id', venueId).single(),
    ])
    if (genres.error || events.error || venue.error) throw new Error('Could not load venue events.')
    return { genres: genres.data, events: events.data, capacity: venue.data.capacity }
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const venueId = requireVenue(context)
    const body = await requestObject(request)
    if (typeof body.requestId !== 'string' || !uuid.test(body.requestId)) throw new MobileError(400, 'Invalid event request.')
    const { fields, genres } = eventForm(body)
    const result = await createVenueEvent(context.supabase, context.userId, {
      venueId, title: fields.title, description: fields.description, eventDate: fields.event_date,
      startTime: fields.start_time, attendeeCapacity: Number(fields.attendee_capacity),
      neededArtistCount: Number(fields.needed_artist_count), artistNeedDescription: fields.artist_need_description,
      genreIds: genres,
    }, body.requestId)
    if (!result.success) throw new MobileError(400, result.error ?? 'Could not create the event.')
    revalidatePath('/dashboard/backstage')
    revalidatePath('/dashboard/calendar')
    return { id: result.eventId }
  })
}

export function PATCH(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const body = await requestObject(request)
    const { eventId, revision, operation } = body
    if (typeof eventId !== 'string' || typeof revision !== 'number' || !Number.isSafeInteger(revision) ||
      (operation !== 'save' && operation !== 'publish' && operation !== 'activate')) throw new MobileError(400, 'Invalid event request.')
    const { draft, editor } = await ownerEditor(context, eventId)
    if (revision !== draft.revision || body.updatedAt !== editor.updatedAt) throw new MobileError(409, 'This draft changed in another session. Reload to review it.')
    if (operation === 'activate') {
      const { data, error } = await context.supabase.from('events').update({ status: 'active' })
        .eq('id', eventId).eq('venue_id', context.identity.id).eq('updated_at', editor.updatedAt)
        .eq('is_public', true).eq('status', 'draft').select('slug').maybeSingle()
      if (error) throw error
      if (!data) throw new MobileError(409, 'Reload the event to check its status.')
      revalidatePath('/events')
      revalidatePath('/events/' + data.slug)
      revalidatePath('/dashboard/backstage')
      revalidatePath('/dashboard/calendar')
      return { status: 'active' }
    }
    const changes = operation === 'save'
      ? mergeEventEdits(draft.changes, editor, eventForm(body), body.publicOnPublish === true)
      : draft.changes
    const result = await writeStudioDraft(context.supabase, 'event', eventId, revision, operation, changes)
    if (result.error) throw new MobileError(400, result.error)
    return { revision: result.revision }
  })
}
