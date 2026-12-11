import assert from 'node:assert/strict'
import test from 'node:test'
import { emailAlreadyRegistered } from './signup-result'

test('confirmed duplicate signups offer recovery on explicit and empty-identity responses', () => {
  const data = { session: null, user: null }
  for (const code of ['email_exists', 'user_already_exists'])
    assert.equal(emailAlreadyRegistered({ data, error: { code } }), true)
  assert.equal(emailAlreadyRegistered({ data: { ...data, user: { identities: [] } }, error: null }), true)
})

test('fresh, invited, ambiguous and rate-limited signups keep their normal outcomes', () => {
  for (const user of [null, {}, { identities: [{}] }, { invited_at: '2026-12-01', identities: [] }])
    assert.equal(emailAlreadyRegistered({ data: { user, session: null }, error: null }), false)
  assert.equal(emailAlreadyRegistered({ data: { user: { identities: [] }, session: {} }, error: null }), false)
  assert.equal(emailAlreadyRegistered({ data: { user: null, session: null }, error: { code: 'over_email_send_rate_limit' } }), false)
})
