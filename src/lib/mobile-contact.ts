import type { selectedContext } from './mobile-api'
import type { DirectoryEntry } from './mobile-discovery'

type Context = Awaited<ReturnType<typeof selectedContext>>

export async function contactOptions({ supabase, identity }: Context, targetKind: 'venue' | 'band', entries: DirectoryEntry[]) {
  const ids = entries.filter(row => row.canContact).map(row => row.id)
  if (!ids.length) return entries
  const threads = () => supabase.from('private_chat_threads')
    .select('participant_one_id,participant_two_id').in('status', ['blocked', 'pending'])
  const [outgoing, incoming] = await Promise.all([
    threads().eq('participant_one_kind', identity.kind).eq('participant_one_id', identity.id)
      .eq('participant_two_kind', targetKind).in('participant_two_id', ids),
    threads().eq('participant_two_kind', identity.kind).eq('participant_two_id', identity.id)
      .eq('participant_one_kind', targetKind).in('participant_one_id', ids),
  ])
  if (outgoing.error || incoming.error) throw outgoing.error ?? incoming.error
  const unavailable = new Set([...outgoing.data.map(row => row.participant_two_id), ...incoming.data.map(row => row.participant_one_id)])
  return entries.map(row => ({ ...row, canContact: row.canContact && !unavailable.has(row.id) }))
}
