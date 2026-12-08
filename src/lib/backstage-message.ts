import type { SupabaseClient } from '@supabase/supabase-js'
import type { ManagedIdentity } from './managed-identity'
import type { Database } from '@/types/database'

export async function insertBackstageReply(
  context: { supabase: SupabaseClient<Database>; userId: string; identity: ManagedIdentity },
  eventId: string,
  body: string,
  requestId?: string
) {
  const { identity, userId, supabase } = context
  const sender = {
    event_id: eventId,
    sender_kind: identity.kind === 'band' ? 'artist' as const : 'venue' as const,
    sender_user_id: userId,
    sender_band_id: identity.kind === 'band' ? identity.id : null,
  }
  const { error } = await supabase.from('backstage_messages').insert({
    ...sender, body, ...(requestId && { id: requestId }),
  })
  if (error) {
    if (error.code !== '23505' || !requestId) throw new Error('Could not send your message. Try again.')
    // The primary key serializes retries. A collision is success only for the
    // same event, account, profile and contents, including for simultaneous sends.
    const { data } = await supabase.from('backstage_messages')
      .select('sender_kind, sender_band_id, body')
      .eq('id', requestId).eq('event_id', eventId).eq('sender_user_id', userId).maybeSingle()
    if (!data || data.sender_kind !== sender.sender_kind || data.sender_band_id !== sender.sender_band_id || data.body !== body)
      throw new Error('Could not confirm your message. Check Backstage and try again.')
  }
}
