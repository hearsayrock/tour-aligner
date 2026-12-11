import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import type { Database } from '@/types/database'
import { ChatDockAccessError, requireOwnedChatProfile } from '@/lib/chat-dock-server'
import { TERMS_DOCUMENT_KEY, TERMS_DOCUMENT_VERSION } from '@/lib/legal'

const stagingUrl = 'https://zdfmylywoewtncrnqvod.supabase.co'

export class MobileError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function mobileResponse(run: () => Promise<unknown>) {
  const headers = { 'Cache-Control': 'private, no-store' }
  try {
    return NextResponse.json(await run(), { headers })
  } catch (error) {
    const status = error instanceof MobileError ? error.status : error instanceof ChatDockAccessError ? 403 : 503
    const message = error instanceof MobileError || error instanceof ChatDockAccessError
      ? error.message : 'Could not load this page. Try again.'
    return NextResponse.json({ error: message }, { status, headers })
  }
}

export async function requestObject(request: Request): Promise<Record<string, unknown>> {
  const data: unknown = await request.json().catch(() => null)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new MobileError(400, 'Invalid request.')
  return data as Record<string, unknown>
}

export function mobileDatabase(token?: string) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== stagingUrl)
    throw new MobileError(503, 'The mobile staging API is unavailable.')
  return createClient<Database>(stagingUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(token && { global: { headers: { Authorization: `Bearer ${token}` } } }),
  })
}

export async function mobileAccount(request: Request) {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  const supabase = mobileDatabase(token)
  if (!token) throw new MobileError(401, 'Sign in to continue.')
  const { data, error } = await supabase.auth.getUser(token)
  if (error && (!error.status || error.status >= 500)) throw new Error('Authentication unavailable')
  if (error || !data.user) throw new MobileError(401, 'Sign in again to continue.')
  return { supabase, userId: data.user.id, email: data.user.email ?? '' }
}

export async function mobileTermsAccount(request: Request) {
  const account = await mobileAccount(request)
  if (!await acceptedTerms(account)) throw new MobileError(428, 'Accept the current Terms to continue.')
  return account
}

export async function acceptedTerms({ supabase, userId }: Awaited<ReturnType<typeof mobileAccount>>) {
  const { data, error } = await supabase.from('legal_document_acceptances').select('id')
    .eq('user_id', userId).eq('document_key', TERMS_DOCUMENT_KEY)
    .eq('document_version', TERMS_DOCUMENT_VERSION).maybeSingle()
  if (error) throw new Error('Terms check unavailable')
  return Boolean(data)
}

export async function selectedContext(request: Request) {
  const account = await mobileTermsAccount(request)
  const params = new URL(request.url).searchParams
  const kind = params.get('kind')
  const id = params.get('profileId') ?? ''
  if ((kind !== 'band' && kind !== 'venue') || !uuid.test(id))
    throw new MobileError(400, 'Choose an artist or venue profile.')
  return requireOwnedChatProfile(account.supabase, account.userId, { kind, id })
}
