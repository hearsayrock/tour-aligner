'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { hasFullWorkspaceAccess } from '@/lib/deployment-environment'
import { writeArtistFollow } from '@/lib/artist-network-data'
import { getManagedUserData } from '@/lib/managed-user-data'
import { ACTIVE_IDENTITY_COOKIE, resolveRequiredActiveIdentity, type ManagedIdentity } from '@/lib/managed-identity'

export async function setArtistFollow(artistId: string, targetId: string, following: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sign in to follow artists.' }
  if (typeof following !== 'boolean') return { error: 'Choose whether to follow this artist.' }

  const { bands, venues, profile } = await getManagedUserData(user.id)
  if (!hasFullWorkspaceAccess(profile?.is_admin === true)) return { error: 'Following is unavailable.' }
  const identities: ManagedIdentity[] = [
    ...bands.map((band) => ({ kind: 'band' as const, id: band.id, name: band.name, href: `/dashboard/bands/${band.id}/edit` })),
    ...venues.map((venue) => ({ kind: 'venue' as const, id: venue.id, name: venue.name, href: `/dashboard/venues/${venue.id}/edit` })),
  ]
  const cookieStore = await cookies()
  const { activeIdentity } = resolveRequiredActiveIdentity(cookieStore.get(ACTIVE_IDENTITY_COOKIE)?.value, identities)
  if (activeIdentity?.kind !== 'band' || activeIdentity.id !== artistId) {
    return { error: 'Choose the artist profile you want to follow from.' }
  }
  const result = await writeArtistFollow(supabase, artistId, targetId, following)
  if (result.error) return { error: result.error }
  revalidatePath('/dashboard/bands')
  revalidatePath(`/bands/${result.slug}`)
  return { following }
}
