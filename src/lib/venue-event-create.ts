import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { slugify } from '@/lib/events'

type EventDatabase = SupabaseClient<Database>

export type RecurrenceInput = {
  weekdays: number[]
  limitType: 'count' | 'end_date'
  occurrenceCount?: number | null
  endDate?: string | null
}
export type EventStudioDetails = {
  eventDate: string
  startTime: string
  genreIds: string[]
  artistNeedDescription: string
  attendeeCapacity: number
  neededArtistCount: number
}

export const DEFAULT_RECURRENCE_COUNT = 12
const MAX_RECURRENCE_OCCURRENCES = 104

export function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? ''
}

export function parseIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) return null

  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return date
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number) {
  const next = new Date(date.getTime())
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function normalizeWeekdays(weekdays: number[]) {
  return Array.from(
    new Set(
      weekdays
        .map((weekday) => Number(weekday))
        .filter((weekday) => Number.isInteger(weekday) && weekday >= 0 && weekday <= 6)
    )
  ).sort((a, b) => a - b)
}

function normalizeIsoDates(dates: string[]) {
  return Array.from(
    new Set(
      dates.filter((date) => parseIsoDate(date))
    )
  ).sort()
}

export function buildOccurrenceDates(startIso: string, recurrence?: RecurrenceInput | null) {
  if (!recurrence) return { dates: [startIso] }

  const startDate = parseIsoDate(startIso)
  if (!startDate) return { error: 'Event date is invalid.' }

  const weekdays = normalizeWeekdays(recurrence.weekdays)
  if (weekdays.length === 0) return { error: 'Choose at least one recurring weekday.' }

  if (recurrence.limitType === 'count') {
    const occurrenceCount = recurrence.occurrenceCount ?? DEFAULT_RECURRENCE_COUNT
    if (!Number.isInteger(occurrenceCount) || occurrenceCount < 1) {
      return { error: 'Occurrence count must be at least 1.' }
    }
    if (occurrenceCount > MAX_RECURRENCE_OCCURRENCES) {
      return { error: `Recurring events are limited to ${MAX_RECURRENCE_OCCURRENCES} occurrences.` }
    }

    const dates: string[] = []
    for (let cursor = startDate; dates.length < occurrenceCount; cursor = addDays(cursor, 1)) {
      if (weekdays.includes(cursor.getUTCDay())) dates.push(toIsoDate(cursor))
    }
    return { dates, weekdays, occurrenceCount }
  }

  const endDate = recurrence.endDate ? parseIsoDate(recurrence.endDate) : null
  if (!endDate) return { error: 'Choose an end date for recurring events.' }
  if (endDate < startDate) return { error: 'Recurring end date must be on or after the first event date.' }

  const dates: string[] = []
  for (let cursor = startDate; cursor <= endDate; cursor = addDays(cursor, 1)) {
    if (weekdays.includes(cursor.getUTCDay())) dates.push(toIsoDate(cursor))
    if (dates.length > MAX_RECURRENCE_OCCURRENCES) {
      return { error: `Recurring events are limited to ${MAX_RECURRENCE_OCCURRENCES} occurrences.` }
    }
  }

  if (dates.length === 0) return { error: 'The recurrence settings do not create any events.' }
  return { dates, weekdays, endDate: toIsoDate(endDate) }
}

export async function ensureVenueOwner(
  supabase: EventDatabase,
  venueId: string,
  userId: string
) {
  const { data: venue } = await supabase
    .from('venues')
    .select('id, name, slug, claimed_by_user_id')
    .eq('id', venueId)
    .eq('claimed_by_user_id', userId)
    .eq('is_active', true)
    .single()

  return venue
}

async function uniqueEventSlug(
  supabase: EventDatabase,
  title: string,
  eventDate: string
) {
  const base = slugify(`${title}-${eventDate}`) || `event-${eventDate}`
  let candidate = base
  let suffix = 2

  while (true) {
    const { data } = await supabase.from('events').select('id').eq('slug', candidate).maybeSingle()
    if (!data) return candidate
    candidate = `${base}-${suffix}`
    suffix += 1
  }
}

export type CreateEventInput = EventStudioDetails & {
  venueId: string
  title: string
  eventDates?: string[]
  description: string
  recurrence?: RecurrenceInput | null
}

export async function createVenueEvent(
  supabase: EventDatabase,
  userId: string,
  input: CreateEventInput,
  requestId?: string
) {
  const venue = await ensureVenueOwner(supabase, input.venueId, userId)
  if (!venue) return { error: 'You can only create events for claimed venues you manage.' }

  // A retry after the phone lost the response must reopen the same completed draft.
  if (requestId) {
    const { data: existing, error } = await supabase.from('events')
      .select('id, slug, backstage_messages!inner(id)').eq('id', requestId)
      .eq('venue_id', input.venueId).eq('created_by_user_id', userId)
      .eq('backstage_messages.sender_kind', 'system').limit(1, { foreignTable: 'backstage_messages' }).maybeSingle()
    if (error) return { error: error.message }
    if (existing) return { success: true as const, eventId: existing.id, eventSlug: existing.slug,
      eventIds: [existing.id], createdCount: 1 }
  }

  const title = normalizeText(input.title)
  const artistNeedDescription = normalizeText(input.artistNeedDescription)
  const description = normalizeText(input.description)
  const genreIds = Array.from(new Set(input.genreIds.filter(Boolean)))

  if (!title) return { error: 'Event title is required.' }
  if (!input.eventDate) return { error: 'Event date is required.' }
  if (!input.startTime) return { error: 'Show start time is required.' }
  if (genreIds.length === 0) return { error: 'Choose at least one event genre.' }
  if (!artistNeedDescription) return { error: 'Describe the artists needed for this event.' }
  if (!description) return { error: 'Event description is required.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate) || !parseIsoDate(input.eventDate) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime))
    return { error: 'Enter a valid event date and start time.' }
  if (!Number.isInteger(input.attendeeCapacity) || input.attendeeCapacity < 1) {
    return { error: 'Attendee capacity must be at least 1.' }
  }
  if (!Number.isInteger(input.neededArtistCount) || input.neededArtistCount < 1) {
    return { error: 'Needed artist count must be at least 1.' }
  }

  const isRecurring = !!input.recurrence
  const recurrenceResult = isRecurring
    ? buildOccurrenceDates(input.eventDate, input.recurrence)
    : { dates: normalizeIsoDates([input.eventDate, ...(input.eventDates ?? [])]) }
  if (recurrenceResult.error) return { error: recurrenceResult.error }

  const occurrenceDates = recurrenceResult.dates ?? [input.eventDate]
  if (occurrenceDates.length === 0) return { error: 'Choose at least one event date.' }
  if (occurrenceDates.length > MAX_RECURRENCE_OCCURRENCES) {
    return { error: `Event creation is limited to ${MAX_RECURRENCE_OCCURRENCES} dates.` }
  }
  let seriesId: string | null = null

  const { data: unavailableDates, error: unavailableError } = await supabase
    .from('venue_unavailable_dates')
    .select('unavailable_date')
    .eq('venue_id', input.venueId)
    .in('unavailable_date', occurrenceDates)

  if (unavailableError) return { error: unavailableError.message }
  if ((unavailableDates ?? []).length > 0) {
    const blockedDate = unavailableDates?.[0]?.unavailable_date
    return { error: blockedDate ? `${blockedDate} is marked unavailable.` : 'One or more dates are marked unavailable.' }
  }

  if (isRecurring) {
    const { data: series, error: seriesError } = await supabase
      .from('event_series')
      .insert({
        venue_id: input.venueId,
        created_by_user_id: userId,
        recurrence_weekdays: recurrenceResult.weekdays ?? normalizeWeekdays(input.recurrence?.weekdays ?? []),
        start_date: input.eventDate,
        start_time: input.startTime,
        limit_type: input.recurrence?.limitType ?? 'count',
        occurrence_count: input.recurrence?.limitType === 'count'
          ? input.recurrence.occurrenceCount ?? DEFAULT_RECURRENCE_COUNT
          : null,
        recurrence_end_date: input.recurrence?.limitType === 'end_date'
          ? input.recurrence.endDate
          : null,
      })
      .select('id')
      .single()

    if (seriesError || !series) return { error: seriesError?.message ?? 'Unable to create recurring event series.' }
    seriesId = series.id
  }

  const eventRows = []
  for (const [index, eventDate] of occurrenceDates.entries()) {
    eventRows.push({
      ...(requestId && { id: requestId }),
      venue_id: input.venueId,
      created_by_user_id: userId,
      event_series_id: seriesId,
      series_occurrence_index: seriesId ? index + 1 : null,
      title,
      slug: await uniqueEventSlug(supabase, title, eventDate),
      event_date: eventDate,
      start_time: input.startTime,
      artist_need_description: artistNeedDescription,
      description,
      attendee_capacity: input.attendeeCapacity,
      needed_artist_count: input.neededArtistCount,
      is_public: false,
      is_accepting_artists: true,
      status: 'draft' as const,
    })
  }

  const { data: events, error } = await supabase
    .from('events')
    .insert(eventRows)
    .select('id, slug')

  if (error || !events || events.length === 0) {
    if (seriesId) await supabase.from('event_series').delete().eq('id', seriesId)
    return { error: error?.message ?? 'Unable to create event.' }
  }

  const { error: genreError } = await supabase
    .from('event_genres')
    .insert(events.flatMap((event) => genreIds.map((genreId) => ({ event_id: event.id, genre_id: genreId }))))

  if (genreError) {
    await supabase.from('events').delete().in('id', events.map((event) => event.id))
    if (seriesId) await supabase.from('event_series').delete().eq('id', seriesId)
    return { error: genreError.message }
  }

  const { error: messageError } = await supabase.from('backstage_messages').insert(
    events.map((event) => ({
      event_id: event.id,
      sender_user_id: userId,
      sender_kind: 'system' as const,
      body: 'Backstage was created for this event.',
    }))
  )

  if (messageError) {
    await supabase.from('events').delete().in('id', events.map((event) => event.id))
    if (seriesId) await supabase.from('event_series').delete().eq('id', seriesId)
    return { error: messageError.message }
  }

  return {
    success: true as const,
    eventId: events[0].id,
    eventSlug: events[0].slug,
    eventIds: events.map((event) => event.id),
    createdCount: events.length,
    seriesId: seriesId ?? undefined,
  }
}
