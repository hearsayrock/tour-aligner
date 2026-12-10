import { eventPaths } from '@/lib/event-paths'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import { isLogisticsPatch, logisticsLabels } from '@/lib/show-logistics'

function eventId(request: Request) {
  const id = new URL(request.url).searchParams.get('eventId')
  if (!id || !uuid.test(id)) throw new MobileError(400, 'Choose an event.')
  return id
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    const { data, error } = await supabase.rpc('read_show_logistics', {
      p_event_id: eventId(request), p_profile_kind: identity.kind, p_profile_id: identity.id,
    })
    if (error) throw error
    if (data == null) throw new MobileError(403, 'This profile cannot view these show details.')
    return { logistics: data, fields: Object.entries(logisticsLabels) }
  })
}

export function PATCH(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity } = await selectedContext(request)
    if (identity.kind !== 'venue') throw new MobileError(403, 'Only the host venue can edit logistics.')
    const id = eventId(request)
    const { fields } = await requestObject(request)
    if (!isLogisticsPatch(fields)) throw new MobileError(400, 'Check the logistics fields.')
    const { data: slug, error } = await supabase.rpc('save_show_logistics', {
      p_event_id: id, p_venue_id: identity.id, p_fields: fields,
    })
    if (error?.code === 'P0001') throw new MobileError(403, error.message)
    if (error) throw error
    eventPaths(id, slug)
    return { saved: true }
  })
}
