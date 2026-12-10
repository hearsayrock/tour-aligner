import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export async function loadArtistFollowState(supabase: SupabaseClient<Database>, artistId: string, targetIds: string[]) {
  if (targetIds.length === 0) return { following: new Set<string>(), followers: new Set<string>(), available: true }

  const [outgoing, incoming] = await Promise.all([
    supabase.from('artist_follows').select('followed_band_id').eq('follower_band_id', artistId).in('followed_band_id', targetIds),
    supabase.from('artist_follows').select('follower_band_id').eq('followed_band_id', artistId).in('follower_band_id', targetIds),
  ])

  return {
    following: new Set((outgoing.data ?? []).map((row) => row.followed_band_id)),
    followers: new Set((incoming.data ?? []).map((row) => row.follower_band_id)),
    available: !outgoing.error && !incoming.error,
  }
}

export async function writeArtistFollow(supabase: SupabaseClient<Database>, artistId: string, targetId: string, following: boolean) {
  if (artistId === targetId) return { error: 'An artist cannot follow their own profile.' }

  const { data: target, error: targetError } = await supabase.from('bands').select('slug').eq('id', targetId).eq('is_active', true).maybeSingle()
  if (targetError || !target) return { error: 'This artist is unavailable. Refresh the page and try again.' }

  const result = following
    ? await supabase.from('artist_follows').upsert({ follower_band_id: artistId, followed_band_id: targetId }, { onConflict: 'follower_band_id,followed_band_id', ignoreDuplicates: true })
    : await supabase.from('artist_follows').delete().eq('follower_band_id', artistId).eq('followed_band_id', targetId)
  if (result.error) return { error: 'Could not update this follow. Please try again.' }

  return { slug: target.slug, following }
}

const PAGE_SIZE = 25

export async function searchArtistDirectory(supabase: SupabaseClient<Database>, artistId: string | null, view: string,
  genreId: string | null, filters: { q?: string; radius?: string; artistType?: string }, requestedPage: number) {
  let page = requestedPage
  const query = () => supabase.rpc('search_artist_directory', {
    p_artist_id: artistId,
    p_view: view,
    p_query: filters.q?.trim() ?? '',
    p_genre_id: genreId,
    p_radius: filters.radius ?? '',
    p_artist_type: filters.artistType ?? '',
  }, { count: 'exact' }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

  let result = await query()
  // PostgREST may reject a stale page after unfollowing the last result on it.
  if (result.error?.code === 'PGRST103' && page > 1) {
    page = 1
    result = await query()
  }
  const totalPages = Math.max(1, Math.ceil((result.count ?? 0) / PAGE_SIZE))
  if (!result.error && page > totalPages) {
    page = totalPages
    result = await query()
  }
  return { result, page, totalPages }
}
