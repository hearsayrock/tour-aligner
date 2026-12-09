import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
// @ts-expect-error Node's TypeScript runner needs the explicit extension.
import { editorFromEvent, managesEvent, mergeEventEdits } from './event-editor.ts'
// @ts-expect-error Node's TypeScript runner needs the explicit extension.
import { availableEvents } from './available-events.ts'

const event = {
  title: 'Original', description: 'Original bill', event_date: '2026-12-10', start_time: '20:00:00',
  attendee_capacity: 100, needed_artist_count: 2, artist_need_description: 'Two openers',
  is_public: false, status: 'draft' as const, updated_at: '2026-12-09T00:00:00Z',
}

test('only the selected managing venue can open the editor, including on a multi-profile account', () => {
  assert.ok(managesEvent({ kind: 'venue', id: 'host' }, 'host'))
  assert.equal(managesEvent({ kind: 'venue', id: 'other-owned-venue' }, 'host'), false)
  assert.equal(managesEvent({ kind: 'band', id: 'host' }, 'host'), false)
  assert.equal(managesEvent({ kind: 'all' }, 'host'), false)
})

test('phone resumes a private web draft and preserves its settings when saving or publishing', () => {
  const web = { fields: { description: 'Web draft', is_public: 'false' }, genres: ['rock'], look: { layout: 'poster' } }
  const original = editorFromEvent(event, ['folk'], web, 4)
  assert.equal(original.fields.description, 'Web draft')
  assert.equal(original.revision, 4)
  assert.deepEqual(original.genres, ['rock'])
  const form = { fields: { ...original.fields, event_date: '2026-12-11', start_time: '21:30', title: 'Phone edit' }, genres: ['punk'] }
  const saved = mergeEventEdits(web, original, form, false)
  assert.deepEqual(saved, { look: web.look, fields: { ...web.fields, title: 'Phone edit', event_date: '2026-12-11', start_time: '21:30' }, genres: ['punk'] })
  assert.equal(event.title, 'Original')
  const resumed = editorFromEvent(event, ['folk'], saved, 5)
  assert.deepEqual(resumed.fields, form.fields)
  assert.deepEqual(resumed.genres, form.genres)
  const published = mergeEventEdits(saved, resumed, form, true)
  assert.deepEqual(published, { ...saved, fields: { ...saved.fields, is_public: 'true' } })
})

test('legacy events with no private draft open with their live fields and no spurious time or genre edit', () => {
  const initial = editorFromEvent(event, ['rock', 'punk'], {}, 0)
  assert.equal(initial.fields.start_time, '20:00')
  assert.deepEqual(mergeEventEdits({}, initial, { ...initial, genres: ['punk', 'rock'] }, true),
    { fields: { is_public: 'true' } })
})

test('discovery uses public, accepting, draft or active events from the website UTC date', async () => {
  let query: URLSearchParams | undefined
  const db = createClient<Database>('https://fixture.invalid', 'public-fixture-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async url => {
      query = new URL(String(url)).searchParams
      return Response.json([])
    } },
  })
  const { error } = await availableEvents(db, new Date('2026-12-09T20:30:00-08:00'))
  assert.equal(error, null)
  assert.ok(query)
  assert.equal(query.get('is_public'), 'eq.true')
  assert.equal(query.get('is_accepting_artists'), 'eq.true')
  assert.equal(query.get('status'), 'in.(draft,active)')
  assert.equal(query.get('event_date'), 'gte.2026-12-10')
  assert.equal(query.get('order'), 'event_date.asc')
  assert.doesNotMatch(query.get('select')!, /logistics|studio_drafts|backstage_messages/)
})
