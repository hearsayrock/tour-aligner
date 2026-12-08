import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
// @ts-expect-error Node's TypeScript runner requires the explicit extension.
import { insertBackstageReply } from './backstage-message.ts'

test('a retried mobile send saves one row and can only acknowledge the original payload and sender', async () => {
  type Row = Database['public']['Tables']['backstage_messages']['Insert']
  const saved = new Map<string, Row>()
  const supabase = createClient<Database>('https://fixture.invalid', 'fixture-public-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url, options) => {
      const params = new URL(String(url)).searchParams
      if (options?.method === 'POST') {
        const row: Row = JSON.parse(String(options.body))
        if (!row.id) throw new Error('Expected a mobile request ID')
        if (saved.has(row.id)) return Response.json({ code: '23505' }, { status: 409 })
        saved.set(row.id, row)
        return new Response(null, { status: 201 })
      }
      const matches = Array.from(saved.values()).filter(row =>
        params.get('id') === 'eq.' + row.id && params.get('event_id') === 'eq.' + row.event_id &&
        params.get('sender_user_id') === 'eq.' + row.sender_user_id
      )
      return Response.json(matches)
    } },
  })
  const identity = { id: 'band-a', kind: 'band' as const, name: 'Artist A', href: '' }
  const account = { supabase, userId: 'first', identity }
  const send = () => insertBackstageReply(account, 'show', 'Reply', 'request-1')
  await Promise.all([send(), send()])
  assert.equal(saved.size, 1)
  assert.equal(saved.get('request-1')?.sender_band_id, 'band-a')
  await assert.rejects(insertBackstageReply(account, 'show', 'Edited', 'request-1'))
  await assert.rejects(insertBackstageReply(account, 'other-show', 'Reply', 'request-1'))
  await assert.rejects(insertBackstageReply({ ...account, userId: 'second' }, 'show', 'Reply', 'request-1'))
  await assert.rejects(insertBackstageReply({ ...account, identity: { ...identity, id: 'band-b' } }, 'show', 'Reply', 'request-1'))
  await assert.rejects(insertBackstageReply({ ...account, identity: { ...identity, kind: 'venue' } }, 'show', 'Reply', 'request-1'))
  await insertBackstageReply(account, 'show', 'Reply', 'request-2')
  assert.equal(saved.size, 2)
})
