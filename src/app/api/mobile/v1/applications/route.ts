import { reviewEventApplication, submitEventApplication } from '@/lib/event-applications'
import { eventPaths } from '@/lib/event-paths'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'

function eventId(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new MobileError(400, 'Choose an event.')
  return value
}

function applicationError(error: { code: string; message: string }): never {
  if (error.code === '42501') throw new MobileError(403, 'Switch to the profile that manages this application.')
  if (error.code === 'P0001') throw new MobileError(409, error.message)
  throw error
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const body = await requestObject(request)
    if (identity.kind !== 'band' || body.bandId !== identity.id)
      throw new MobileError(403, 'Choose the artist profile you want to apply with.')
    const id = eventId(body.eventId)
    if (typeof body.note !== 'string' || !body.note.trim()) throw new MobileError(400, 'Add an application note.')
    const { data, error } = await submitEventApplication(supabase, id, identity.id, body.note)
    if (error) applicationError(error)
    eventPaths(id, data.event_slug)
    return { status: data.membership_status }
  })
}

export function PATCH(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    if (identity.kind !== 'venue') throw new MobileError(403, 'Choose the venue that hosts this event.')
    const body = await requestObject(request)
    const id = eventId(body.eventId)
    const { membershipId, response } = body
    if (typeof membershipId !== 'string' || !uuid.test(membershipId) || (response !== 'accepted' && response !== 'declined'))
      throw new MobileError(400, 'Choose an application and a decision.')
    const { data: slug, error } = await reviewEventApplication(supabase, id, identity.id, membershipId, response)
    if (error) applicationError(error)
    eventPaths(id, slug)
    return { status: response }
  })
}
