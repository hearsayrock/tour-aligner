import { eventPaths } from '@/lib/event-paths'
import { getAcceptedMemberships, MEMBERSHIP_STATUS_LABELS } from '@/lib/events'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'

type Context = Awaited<ReturnType<typeof selectedContext>>

function validId(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new MobileError(400, 'Choose an event and artist.')
  return value
}

async function hostEvent({ supabase, identity }: Context, eventId: string) {
  if (identity.kind !== 'venue') throw new MobileError(403, 'Choose the venue that hosts this event.')
  const { data, error } = await supabase.from('events').select('slug,status')
    .eq('id', eventId).eq('venue_id', identity.id).maybeSingle()
  if (error) throw error
  if (!data) throw new MobileError(403, 'Choose the venue that hosts this event.')
  return data
}

async function artistMembership({ supabase, identity }: Context, eventId: string) {
  if (identity.kind !== 'band') throw new MobileError(403, 'Choose the invited artist profile.')
  const { data, error } = await supabase.from('event_artist_memberships')
    .select('id,status,invited_at,invitation_note,events(slug)').eq('band_id', identity.id).eq('event_id', eventId).maybeSingle()
  if (error) throw error
  if (!data) throw new MobileError(404, 'No invitation for this artist.')
  return data
}

async function candidates(context: Context, memberIds: string[], search: string) {
  const { supabase, identity } = context
  const { data: blocked, error } = await supabase.from('private_chat_threads')
    .select('participant_one_kind,participant_one_id,participant_two_id').eq('status', 'blocked')
    .or(`and(participant_one_kind.eq.venue,participant_one_id.eq.${identity.id},participant_two_kind.eq.band),and(participant_two_kind.eq.venue,participant_two_id.eq.${identity.id},participant_one_kind.eq.band)`)
  if (error) throw error
  const excluded = [...memberIds, ...blocked.map(t => t.participant_one_kind === 'venue' ? t.participant_two_id : t.participant_one_id)]
  let query = supabase.from('bands').select('id,name,slug').eq('is_active', true)
    .ilike('name', `%${search.replace(/[\\%_]/g, '\\$&')}%`).order('name').order('id').limit(30)
  if (excluded.length) query = query.not('id', 'in', '(' + excluded.join(',') + ')')
  const result = await query
  if (result.error) throw result.error
  return result.data
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const params = new URL(request.url).searchParams
    const eventId = validId(params.get('eventId'))
    let canInvite = false
    if (context.identity.kind === 'venue') {
      const event = await hostEvent(context, eventId)
      canInvite = event.status === 'draft' || event.status === 'active'
    } else {
      const member = await artistMembership(context, eventId)
      if (params.get('view') === 'invitation') return {
        status: member.status, id: member.id, invitedAt: member.invited_at,
        note: member.status === 'invited' ? member.invitation_note : null,
      }
      if (!getAcceptedMemberships([member]).length) throw new MobileError(403, 'Accept the invitation to open Backstage.')
    }
    const { data, error } = await context.supabase.from('event_artist_memberships')
      .select('id,band_id,status,source,application_note,bands(name)').eq('event_id', eventId).order('created_at').order('id')
    if (error) throw error
    const visible = context.identity.kind === 'venue' ? data : getAcceptedMemberships(data)
    const search = params.get('search')?.trim() ?? ''
    return {
      lineup: visible.map(row => {
        const band = Array.isArray(row.bands) ? row.bands[0] : row.bands
        const application = context.identity.kind === 'venue' && row.status === 'applied' && row.source === 'application'
          ? { id: row.id, note: row.application_note } : null
        return { id: row.band_id, name: band?.name ?? 'Unknown artist', status: MEMBERSHIP_STATUS_LABELS[row.status], application }
      }),
      canInvite,
      artists: canInvite && search ? await candidates(context, data.map(row => row.band_id), search) : [],
    }
  })
}

function rpcError(error: { code: string; message: string }) {
  if (error.code === 'P0001') throw new MobileError(409, error.message)
  throw error
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const body = await requestObject(request)
    const eventId = validId(body.eventId)
    const event = await hostEvent(context, eventId)
    const bandId = validId(body.bandId)
    if (typeof body.note !== 'string') throw new MobileError(400, 'Check the invitation note.')
    const band = await context.supabase.from('bands').select('id').eq('id', bandId).eq('is_active', true).maybeSingle()
    if (band.error) throw band.error
    if (!band.data) throw new MobileError(404, 'Artist not found.')
    const { data: status, error } = await context.supabase.rpc('send_event_invitation', {
      p_event_id: eventId, p_band_id: bandId, p_note: body.note.trim(), p_first_invite_only: true,
    })
    if (error) rpcError(error)
    if (!status) throw new MobileError(409, 'This artist already has a membership for this event.')
    eventPaths(eventId, event.slug)
    return { status: MEMBERSHIP_STATUS_LABELS[status] }
  })
}

export function PATCH(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const { eventId, membershipId, invitedAt, response } = await requestObject(request)
    const event = validId(eventId)
    const id = validId(membershipId)
    if ((response !== 'accepted' && response !== 'declined') ||
        (invitedAt !== null && (typeof invitedAt !== 'string' || !Number.isFinite(Date.parse(invitedAt)))))
      throw new MobileError(400, 'Check the invitation response.')
    const member = await artistMembership(context, event)
    if (member.id !== id) throw new MobileError(404, 'No invitation for this artist.')
    const { error } = await context.supabase.rpc('respond_to_event_invitation', {
      p_event_id: event, p_band_id: context.identity.id, p_membership_id: id, p_invited_at: invitedAt, p_response: response,
    })
    if (error) rpcError(error)
    const related = Array.isArray(member.events) ? member.events[0] : member.events
    eventPaths(event, related?.slug)
    return { status: response }
  })
}
