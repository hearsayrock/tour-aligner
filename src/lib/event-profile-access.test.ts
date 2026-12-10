import assert from 'node:assert/strict'
import test from 'node:test'
import type { EventArtistMembership } from '@/types/database'
import type { ManagedIdentity } from './managed-identity'
// @ts-expect-error Node's TypeScript runner needs the explicit extension.
import { getEventProfileAccess } from './events.ts'

test('Backstage follows the acting profile on a login that manages the host and both applicants', () => {
  const profile = (kind: ManagedIdentity['kind'], id: string): ManagedIdentity => ({ kind, id, href: '', name: id })
  const members: Pick<EventArtistMembership, 'band_id' | 'status'>[] = [
    { band_id: 'Mattrix22', status: 'declined' },
    { band_id: 'Yellow F5', status: 'accepted' },
  ]
  const access = (selected: Parameters<typeof getEventProfileAccess>[0]) => getEventProfileAccess(selected, 'Aces', members)
  assert.equal(access(profile('venue', 'Aces')).canViewBackstage, true)
  assert.equal(access(profile('venue', 'other venue')).canViewBackstage, false)
  assert.equal(access(profile('band', 'Yellow F5')).canViewBackstage, true)
  assert.equal(access(profile('band', 'unaffiliated')).canViewBackstage, false)
  assert.equal(access({ kind: 'all' }).canViewBackstage, false)
  for (const status of ['applied', 'invited', 'declined', 'removed', 'removal_requested'] as const) {
    members[0].status = status
    const result = access(profile('band', 'Mattrix22'))
    assert.equal(result.viewerMembership?.status, status)
    assert.equal(result.canViewBackstage, status === 'removal_requested')
  }
})
