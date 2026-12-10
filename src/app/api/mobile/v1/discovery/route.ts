import { contactOptions } from '@/lib/mobile-contact'
import { revalidatePath } from 'next/cache'
import { loadArtistFollowState, searchArtistDirectory, writeArtistFollow } from '@/lib/artist-network-data'
import { availableEvents, eventMatchesSearch, type PublicEvent } from '@/lib/available-events'
import { sortItemsByRank } from '@/lib/fuzzy-search'
import { MobileError, mobileResponse, requestObject, selectedContext, uuid } from '@/lib/mobile-api'
import type { DirectoryPage } from '@/lib/mobile-discovery'
import { venueDirectoryQuery } from '@/lib/venue-directory'

type Context = Awaited<ReturnType<typeof selectedContext>>
const pageSize = 25
const location = (row: { location_city: string | null; location_state: string | null }) =>
  [row.location_city, row.location_state].filter(Boolean).join(', ')

function paginate<T>(rows: T[], requested: number) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(requested, totalPages)
  return { page, totalPages, entries: rows.slice((page - 1) * pageSize, page * pageSize) }
}

async function artists({ supabase, identity }: Context, params: URLSearchParams, page: number, genre: string | null) {
  const artistId = identity.kind === 'band' ? identity.id : null
  const tab = params.get('tab') ?? ''
  const view = artistId && ['similar', 'followers', 'following'].includes(tab) ? tab : 'all'
  const search = await searchArtistDirectory(supabase, artistId, view, genre, Object.fromEntries(params), page)
  if (search.result.error) throw search.result.error
  const ids = search.result.data.map(row => row.band_id)
  if (!ids.length) return { page: search.page, totalPages: search.totalPages, entries: [] }
  const [bands, follows] = await Promise.all([
    supabase.from('bands').select('id,name,slug,location_city,location_state')
      .in('id', ids).eq('is_active', true).eq('page_published', true),
    artistId ? loadArtistFollowState(supabase, artistId, ids) : null,
  ])
  if (bands.error) throw bands.error
  const byId = new Map(bands.data.map(row => [row.id, row]))
  const entries = ids.flatMap(id => {
    const row = byId.get(id)
    if (!row) return []
    return [{ id, name: row.name, slug: row.slug, subtitle: location(row), canContact: artistId !== id,
      following: artistId && artistId !== id && follows?.available ? follows.following.has(id) : undefined }]
  })
  return { entries, page: search.page, totalPages: search.totalPages }
}

async function venues(context: Context, params: URLSearchParams, page: number): Promise<Pick<DirectoryPage, 'entries' | 'page' | 'totalPages'>> {
  const { supabase, userId } = context
  const { baseQuery, fuzzyMatches } = await venueDirectoryQuery(supabase, Object.fromEntries(params), true)
  const query = baseQuery.eq('is_unlisted', false).order('name').order('id')
  // The fuzzy RPC determines rank. Apply pagination after preserving that ordering.
  const result = await (fuzzyMatches ? query : query.range((page - 1) * pageSize, page * pageSize - 1))
  if (result.error?.code === 'PGRST103' && page > 1) return venues(context, params, 1)
  if (result.error) throw result.error
  const rows = fuzzyMatches ? sortItemsByRank(result.data, fuzzyMatches) : result.data
  const entries = rows.map(row => ({ id: row.id, name: row.name, slug: row.slug, subtitle: location(row),
    canContact: !!row.claimed_by_user_id && row.claimed_by_user_id !== userId }))
  if (fuzzyMatches) return paginate(entries, page)
  const totalPages = Math.max(1, Math.ceil((result.count ?? 0) / pageSize))
  if (page > totalPages) return venues(context, params, 1)
  return { entries, page, totalPages }
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const context = await selectedContext(request)
    const params = new URL(request.url).searchParams
    const page = Number(params.get('page') ?? '1')
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000) throw new MobileError(400, 'Choose a directory page.')
    const { data: genres, error } = await context.supabase.from('genres').select('id,name').order('name')
    if (error) throw error
    const genre = genres.find(g => g.id === params.get('genre'))?.id ?? null
    const directory = params.get('directory')
    if (directory === 'artists' || directory === 'venues') {
      const matches = directory === 'artists' ? await artists(context, params, page, genre) : await venues(context, params, page)
      const entries = await contactOptions(context, directory === 'artists' ? 'band' : 'venue', matches.entries)
      return { ...matches, entries, genres } satisfies DirectoryPage
    }
    if (directory !== 'events') throw new MobileError(400, 'Choose a directory.')
    const events = await availableEvents(context.supabase)
    if (events.error) throw events.error
    const entries = (events.data as unknown as PublicEvent[])
      .filter(event => (!genre || event.event_genres?.some(row => row.genres?.id === genre)) && eventMatchesSearch(event, params.get('q') ?? ''))
      .map(event => ({ id: event.id, name: event.title, slug: event.slug,
        subtitle: [event.event_date, event.venues?.name, event.venues && location(event.venues)].filter(Boolean).join(' · ') }))
    return { ...paginate(entries, page), genres } satisfies DirectoryPage
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const { supabase, identity, userId } = await selectedContext(request)
    const { operation, targetKind, targetId, following, message } = await requestObject(request)
    if (typeof targetId !== 'string' || !uuid.test(targetId) || (targetKind !== 'band' && targetKind !== 'venue'))
      throw new MobileError(400, 'Choose an artist or venue.')
    if (identity.kind === targetKind && identity.id === targetId) throw new MobileError(400, 'Choose another profile.')
    const target = targetKind === 'band'
      ? await supabase.from('bands').select('slug').eq('id', targetId).eq('is_active', true).eq('page_published', true).maybeSingle()
      : await supabase.from('venues').select('slug,claimed_by_user_id').eq('id', targetId).eq('is_active', true).eq('is_unlisted', false).maybeSingle()
    if (target.error) throw target.error
    if (!target.data) throw new MobileError(404, 'This profile is unavailable.')
    if (operation === 'follow') {
      if (identity.kind !== 'band' || targetKind !== 'band' || typeof following !== 'boolean')
        throw new MobileError(400, 'Choose an artist profile to follow from.')
      const result = await writeArtistFollow(supabase, identity.id, targetId, following)
      if (result.error) throw new MobileError(409, result.error)
      revalidatePath('/dashboard/bands')
      revalidatePath('/bands/' + result.slug)
      return { following }
    }
    if (operation !== 'contact' || typeof message !== 'string' || !message.trim())
      throw new MobileError(400, 'Add a message.')
    if ('claimed_by_user_id' in target.data && (!target.data.claimed_by_user_id || target.data.claimed_by_user_id === userId))
      throw new MobileError(400, 'This venue is unavailable for contact.')
    const { data, error } = await supabase.rpc('request_private_chat', {
      p_sender_kind: identity.kind, p_sender_id: identity.id, p_recipient_kind: targetKind, p_recipient_id: targetId, p_body: message.trim(),
    })
    if (error) throw error.code === 'P0001' ? new MobileError(409, error.message) : error
    if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.thread_id !== 'string')
      throw new Error('Missing chat')
    if (data.action === 'incoming_pending') throw new MobileError(409, 'Review the incoming request in Chats before sending.')
    if (data.action === 'existing') {
      const sent = await supabase.rpc('send_private_chat_message', {
        p_thread_id: data.thread_id, p_sender_kind: identity.kind, p_sender_id: identity.id, p_body: message.trim(),
      })
      if (sent.error) throw sent.error.code === 'P0001' ? new MobileError(409, sent.error.message) : sent.error
    }
    revalidatePath('/dashboard')
    return { sent: true }
  })
}
