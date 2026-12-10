import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const STATE_NAME_TO_ABBR: Record<string, string> = {
  'alabama': 'AL', 'alaska': 'AK', 'arizona': 'AZ', 'arkansas': 'AR',
  'california': 'CA', 'colorado': 'CO', 'connecticut': 'CT', 'delaware': 'DE',
  'florida': 'FL', 'georgia': 'GA', 'hawaii': 'HI', 'idaho': 'ID',
  'illinois': 'IL', 'indiana': 'IN', 'iowa': 'IA', 'kansas': 'KS',
  'kentucky': 'KY', 'louisiana': 'LA', 'maine': 'ME', 'maryland': 'MD',
  'massachusetts': 'MA', 'michigan': 'MI', 'minnesota': 'MN', 'mississippi': 'MS',
  'missouri': 'MO', 'montana': 'MT', 'nebraska': 'NE', 'nevada': 'NV',
  'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', 'ohio': 'OH', 'oklahoma': 'OK',
  'oregon': 'OR', 'pennsylvania': 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', 'tennessee': 'TN', 'texas': 'TX', 'utah': 'UT',
  'vermont': 'VT', 'virginia': 'VA', 'washington': 'WA', 'west virginia': 'WV',
  'wisconsin': 'WI', 'wyoming': 'WY', 'district of columbia': 'DC',
}

type Filters = { q?: string; location?: string; capacity?: string; age?: string; genre?: string }

export async function venueDirectoryQuery(supabase: SupabaseClient<Database>, filters: Filters, countPages = false) {
  let baseQuery = supabase
    .from('venues')
    .select('*', countPages ? { count: 'exact' } : {})
    .eq('is_active', true)
    .or('capacity.is.null,capacity.lte.2500')

  // Apply filters
  let fuzzyMatches: Array<{ id: string; rank: number }> | null = null
  if (filters.q) {
    const { data, error } = await supabase.rpc('search_venues_fuzzy', {
      p_query: filters.q,
    })

    if (error) throw error
    fuzzyMatches = ((data ?? []) as Array<{ id: string; rank: number }>).filter((match) => !!match.id)

    if (fuzzyMatches.length === 0) {
      baseQuery = baseQuery.in('id', ['00000000-0000-0000-0000-000000000000'])
    } else {
      baseQuery = baseQuery.in('id', fuzzyMatches.map((match) => match.id))
    }
  }
  if (filters.location) {
    const loc = filters.location.trim()
    const cityState = loc.match(/^(.+),\s*([A-Za-z]{2})$/)
    if (cityState) {
      baseQuery = baseQuery
        .ilike('location_city', `%${cityState[1].trim()}%`)
        .ilike('location_state', cityState[2].trim())
    } else if (/^[A-Za-z]{2}$/.test(loc)) {
      baseQuery = baseQuery.ilike('location_state', loc)
    } else {
      const stateAbbr = STATE_NAME_TO_ABBR[loc.toLowerCase()]
      if (stateAbbr) baseQuery = baseQuery.eq('location_state', stateAbbr)
      else baseQuery = baseQuery.ilike('location_city', `%${loc}%`)
    }
  }
  if (filters.capacity) {
    if (filters.capacity === 'small') baseQuery = baseQuery.lt('capacity', 150)
    else if (filters.capacity === 'medium') baseQuery = baseQuery.gte('capacity', 150).lte('capacity', 400)
    else if (filters.capacity === 'large') baseQuery = baseQuery.gt('capacity', 400)
  }
  if (filters.age) baseQuery = baseQuery.eq('age_requirement', filters.age)
  if (filters.genre) {
    const { data: rawVenueIds, error } = await supabase
      .from('venue_genres').select('venue_id').eq('genre_id', filters.genre)
    if (error) throw error
    const venueIds = rawVenueIds as { venue_id: string }[] | null
    baseQuery = baseQuery.in('id', (venueIds ?? []).map((v) => v.venue_id))
  }

  return { baseQuery, fuzzyMatches }
}
