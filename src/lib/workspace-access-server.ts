import { notFound } from 'next/navigation'
import { hasFullWorkspaceAccess, isStagingEnvironment } from '@/lib/deployment-environment'
import type { createClient } from '@/lib/supabase/server'

type Client = Awaited<ReturnType<typeof createClient>>

export async function canUseWorkspace(db: Client, userId?: string) {
  if (isStagingEnvironment()) return true
  if (!userId) return false
  const { data } = await db.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
  return hasFullWorkspaceAccess(data?.is_admin === true)
}

export async function requireWorkspace(db: Client, userId?: string) {
  if (!await canUseWorkspace(db, userId)) notFound()
}
