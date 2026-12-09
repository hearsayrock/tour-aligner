import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
// @ts-expect-error Node's TypeScript runner requires the explicit extension.
import { advanceBackstageRead } from './backstage-read.ts'
// @ts-expect-error Node's TypeScript runner requires the explicit extension.
import { hasUnreadBackstage } from './chat-dock.ts'

const first = '2026-12-15T12:00:00.123450+00:00'
const second = '2026-12-15T12:00:00.123451+00:00'
type State = Database['public']['Tables']['backstage_read_states']['Row']

// Exercise the actual PostgREST requests. Pause a write before applying its
// conflict policy or WHERE predicate, as if the other client won the row lock.
function fixture() {
  const messages = new Map([['first', first]])
  let readAt: string | null = null
  function client(beforeWrite?: (method: string) => Promise<void>) {
    const supabase = createClient<Database>('https://fixture.invalid', 'public-fixture-key', {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async (input, options) => {
        const { pathname, searchParams } = new URL(String(input))
        const method = options?.method ?? 'GET'
        if (pathname.endsWith('/backstage_messages') && method === 'GET') {
          assert.equal(searchParams.get('event_id'), 'eq.show')
          const message = messages.get(searchParams.get('id')?.slice(3) ?? '')
          return message ? Response.json({ created_at: message }) : new Response(null, { status: 406 })
        }
        assert.ok(pathname.endsWith('/backstage_read_states'))
        const body: Partial<State> = JSON.parse(String(options?.body))
        assert.ok(body.last_read_at)
        await beforeWrite?.(method)
        if (method === 'POST') {
          assert.equal(body.event_id, 'show')
          assert.equal(body.user_id, 'artist-user')
          const ignoreConflict = new Headers(options?.headers).get('Prefer')?.includes('resolution=ignore-duplicates')
          if (!readAt || !ignoreConflict) readAt = body.last_read_at
        } else {
          assert.equal(method, 'PATCH')
          assert.equal(searchParams.get('event_id'), 'eq.show')
          assert.equal(searchParams.get('user_id'), 'eq.artist-user')
          const bound = searchParams.get('last_read_at')
          if (readAt && (!bound || (bound.startsWith('lt.') && readAt < bound.slice(3)))) readAt = body.last_read_at
        }
        return new Response(null, { status: 204 })
      } },
    })
    return (messageId: string) => advanceBackstageRead({ supabase, userId: 'artist-user' }, 'show', messageId)
  }
  return { client, messages, readAt: () => readAt }
}

function pause(method: string) {
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  return { started: started.promise, resume: release.resolve, beforeWrite: async (operation: string) => {
    if (operation === method) {
      started.resolve()
      await release.promise
    }
  } }
}

test('a later post arriving during a visible-message acknowledgement remains unread', async () => {
  const db = fixture()
  const delay = pause('POST')
  const reading = db.client(delay.beforeWrite)('first')
  await delay.started
  db.messages.set('second', second)
  delay.resume()
  await reading
  assert.equal(db.readAt(), first)
  assert.equal(hasUnreadBackstage(second, db.readAt()), true)
  await db.client()('second')
  assert.equal(hasUnreadBackstage(second, db.readAt()), false)
})

for (const method of ['POST', 'PATCH']) {
  test(`a delayed read from either client cannot rewind the shared cursor during ${method}`, async () => {
    const db = fixture()
    db.messages.set('second', second)
    const delay = pause(method)
    const older = db.client(delay.beforeWrite)('first')
    await delay.started
    await db.client()('second')
    delay.resume()
    await older
    assert.equal(db.readAt(), second)
    assert.equal(hasUnreadBackstage(second, db.readAt()), false)
  })
}

test('an unknown message cannot advance the room cursor', async () => {
  const db = fixture()
  await assert.rejects(db.client()('missing'))
  assert.equal(db.readAt(), null)
})
