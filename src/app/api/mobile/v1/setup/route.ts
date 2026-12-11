import { hasFullWorkspaceAccess } from '@/lib/deployment-environment'
import { mobileResponse, mobileTermsAccount, MobileError, requestObject, uuid } from '@/lib/mobile-api'
import { artistTypes } from '@/lib/studio/model'

async function venueAccess(account: Awaited<ReturnType<typeof mobileTermsAccount>>) {
  const { data, error } = await account.supabase.from('profiles')
    .select('is_admin,bands!bands_user_id_fkey(id),venues!venues_claimed_by_user_id_fkey(id)')
    .eq('id', account.userId).limit(1, { referencedTable: 'bands' }).limit(1, { referencedTable: 'venues' }).single()
  if (error) throw error
  return hasFullWorkspaceAccess(data.is_admin) && Boolean(data.bands.length || data.venues.length)
}

export function GET(request: Request) {
  return mobileResponse(async () => {
    const account = await mobileTermsAccount(request)
    const params = new URL(request.url).searchParams
    const venueId = params.get('venueId')
    if (venueId !== null) {
      if (!uuid.test(venueId)) throw new MobileError(400, 'Choose a venue.')
      const claim = await account.supabase.from('venue_claims').select('id').eq('user_id', account.userId)
        .eq('venue_id', venueId).eq('status', 'pending').maybeSingle()
      if (claim.error) throw claim.error
      return { pending: Boolean(claim.data) }
    }
    const fullWorkspace = await venueAccess(account)
    const search = params.get('search')?.trim().slice(0, 120)
    if (!fullWorkspace) return { fullWorkspace, venues: [], pending: [] }
    const { supabase, userId } = account
    const [venues, claims] = await Promise.all([
      search ? supabase.from('venues').select('id,name,location_city,location_state').is('claimed_by_user_id', null)
        .eq('is_active', true).eq('is_unlisted', false).ilike('name', '%' + search.replace(/[\\%_]/g, '\\$&') + '%').order('name').limit(30)
        : Promise.resolve({ data: [], error: null }),
      supabase.from('venue_claims').select('venue_id,venues(name)').eq('user_id', userId).eq('status', 'pending')
        .returns<{ venue_id: string; venues: { name: string } | null }[]>(),
    ])
    if (venues.error || claims.error) throw new Error('Venue lookup failed')
    return { fullWorkspace, venues: venues.data, pending: claims.data.map(row => ({ id: row.venue_id, name: row.venues?.name })) }
  })
}

export function POST(request: Request) {
  return mobileResponse(async () => {
    const account = await mobileTermsAccount(request)
    const { supabase, userId } = account
    const { operation, id, name, city, state, artistType } = await requestObject(request)
    if (typeof id !== 'string' || !uuid.test(id)) throw new MobileError(400, 'Choose a profile to continue.')
    if (operation === 'artist' || operation === 'venue') {
      if (typeof name !== 'string' || !name.trim() || name.length > 160 ||
        typeof city !== 'string' || city.length > 160 || typeof state !== 'string' || state.length > 2)
        throw new MobileError(400, 'Check the name and location.')
      if (operation === 'artist') {
        if (typeof artistType !== 'string' || !Object.hasOwn(artistTypes, artistType)) throw new MobileError(400, 'Choose an artist type.')
        const { error } = await supabase.rpc('create_studio_artist', { entity: id, artist_name: name.trim(),
          payload: { look: { preset: 'basement' }, fields: { artist_type: artistType, location_city: city.trim(), location_state: state.trim() } } })
        if (error) throw error
        return { profile: { kind: 'band', id, name: name.trim() } }
      }
    }
    if (operation !== 'claim' && operation !== 'venue') throw new MobileError(400, 'Choose an artist or venue.')
    // The dashboard gates new venues. The website accepts claims on an
    // existing public venue from any signed-in person.
    if (operation === 'venue' && !await venueAccess(account)) throw new MobileError(403, 'Venue setup is unavailable for this account.')
    if (operation === 'venue' && typeof name === 'string' && typeof city === 'string' && typeof state === 'string') {
      if (!city.trim() || !state.trim()) throw new MobileError(400, 'Enter the venue city and state.')
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      if (!slug) throw new MobileError(400, 'Venue name is required.')
      // The stable draft ID also lets a retry finish a claim after the insert succeeded.
      const row = { id, slug, name: name.trim(), location_city: city.trim(), location_state: state.trim().toUpperCase(), default_bill_cap: 4 }
      const inserted = await supabase.from('venues').insert(row)
      if (inserted.error) {
        if (inserted.error.code !== '23505') throw inserted.error
        const existing = await supabase.from('venues').select('id').eq('id', id).maybeSingle()
        if (existing.error) throw existing.error
        if (!existing.data) {
          const alternate = await supabase.from('venues').insert({ ...row, slug: slug + '-' + id })
          if (alternate.error && alternate.error.code !== '23505') throw alternate.error
        }
      }
    }
    const venue = await supabase.from('venues').select('claimed_by_user_id').eq('id', id)
      .eq('is_active', true).eq('is_unlisted', false).maybeSingle()
    if (venue.error) throw venue.error
    if (!venue.data || venue.data.claimed_by_user_id) throw new MobileError(409, 'This venue is unavailable to claim.')
    const { error } = await supabase.from('venue_claims').insert({ venue_id: id, user_id: userId, status: 'pending' })
    if (error) {
      if (error.code !== '23505') throw error
      const existing = await supabase.from('venue_claims').select('id').eq('venue_id', id).eq('user_id', userId).eq('status', 'pending').maybeSingle()
      if (existing.error) throw existing.error
      if (!existing.data) throw new MobileError(409, 'This venue is unavailable to claim.')
    }
    return { pending: true }
  })
}
