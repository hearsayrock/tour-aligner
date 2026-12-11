'use server'
import { managesEvent } from '@/lib/event-editor'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { requireWorkspace } from '@/lib/workspace-access-server'
import { ACTIVE_IDENTITY_COOKIE, resolveActiveIdentity } from '@/lib/managed-identity'
import { uuidPattern, type Changes, type StudioKind } from '@/lib/studio/model'
import { checkStudioPatch, writeStudioDraft } from '@/lib/studio/write'
import type { Json } from '@/types/database'

export async function studioWrite(
  kind: StudioKind,
  id: string,
  revision: number,
  op: 'save' | 'publish' | 'discard',
  patch: Changes
): Promise<{ error?: string; revision?: number }> {
  if (
    !['artist', 'event', 'venue'].includes(kind) ||
    !uuidPattern.test(id) ||
    !['save', 'publish', 'discard'].includes(op)
  )
    return { error: 'Invalid page.' }
  const db = await createClient()
  if (kind !== 'artist') {
    const { data: { user } } = await db.auth.getUser()
    await requireWorkspace(db, user?.id)
    if (kind === 'venue') return writeStudioDraft(db, kind, id, revision, op, patch)
    if (!user) return { error: 'Sign in to edit this event.' }
    const [bands, venues, event] = await Promise.all([
      db.from('bands').select('id,name').eq('user_id', user.id).eq('is_active', true),
      db.from('venues').select('id,name').eq('claimed_by_user_id', user.id).eq('is_active', true),
      db.from('events').select('venue_id').eq('id', id).maybeSingle(),
    ])
    const identity = resolveActiveIdentity((await cookies()).get(ACTIVE_IDENTITY_COOKIE)?.value, [
      ...(bands.data ?? []).map((b) => ({ ...b, kind: 'band' as const, href: '' })),
      ...(venues.data ?? []).map((v) => ({ ...v, kind: 'venue' as const, href: '' })),
    ])
    if (!event.data || !managesEvent(identity, event.data.venue_id))
      return { error: 'Switch to the venue that manages this event.' }
  }
  return writeStudioDraft(db, kind, id, revision, op, patch)
}
export async function createStudioArtist(id: string, name: string, changes: Changes) {
  const error = checkStudioPatch('artist', id, changes, true)
  if (error) return { error }
  const db = await createClient()
  const { data, error: failure } = await db.rpc('create_studio_artist', {
    entity: id,
    artist_name: name,
    payload: changes as unknown as Json,
  })
  if (failure) return { error: failure.message }
  const jar = await cookies()
  jar.set(ACTIVE_IDENTITY_COOKIE, 'band:' + id, { path: '/', sameSite: 'lax', httpOnly: true })
  return { slug: data }
}
