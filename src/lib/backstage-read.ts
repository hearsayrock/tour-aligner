import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export async function advanceBackstageRead(
  { supabase, userId }: { supabase: SupabaseClient<Database>; userId: string },
  eventId: string,
  messageId: string
) {
  const { data: message, error } = await supabase.from('backstage_messages').select('created_at')
    .eq('event_id', eventId).eq('id', messageId).single()
  if (error || !message) throw new Error('Could not find this Backstage message.')

  const key = { event_id: eventId, user_id: userId }
  const states = supabase.from('backstage_read_states')
  // A concurrent first read may insert the row. Never overwrite it on conflict.
  const insert = await states.upsert({ ...key, last_read_at: message.created_at }, { ignoreDuplicates: true })
  if (insert.error) throw new Error('Could not update your read status. Try again.')
  // Postgres checks this predicate under the row lock, even for racing clients.
  const update = await states.update({ last_read_at: message.created_at })
    .match(key).lt('last_read_at', message.created_at)
  if (update.error) throw new Error('Could not update your read status. Try again.')
}
