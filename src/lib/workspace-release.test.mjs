import assert from 'node:assert/strict'
import Module, { createRequire } from 'node:module'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

const require = createRequire(import.meta.url)
const { NextRequest, NextResponse } = require('next/server')

test('regular staging accounts can navigate to Venues and Dashboard while staff tools, Terms and onboarding retain their gates', async t => {
  const artist = { id: 'artist', name: 'Stage Artist', slug: 'stage-artist' }
  let isAdmin = false, signedIn = true, onboarded = true, accepted = true
  const query = {
    select() { return this }, eq() { return this }, limit() { return this },
    async maybeSingle() {
      return { data: { is_admin: isAdmin, bands: onboarded ? [artist] : [], venues: [],
        legal_document_acceptances: accepted ? [{ id: 'accepted' }] : [] } }
    },
  }
  const original = Module._load
  t.mock.method(Module, '_load', function(name, ...args) {
    if (name === '@/lib/supabase/middleware') return { updateSession: async () => ({
      response: NextResponse.next(), user: signedIn ? { id: 'user' } : null, supabase: { from: () => query },
    }) }
    if (name === '@/lib/managed-user-data') return { getManagedUserData: async () => ({
      profile: { is_admin: isAdmin }, bands: [artist], venues: [],
    }) }
    if (name === 'next/headers') return { cookies: async () => ({ get: () => ({ value: 'band:artist' }) }) }
    if (name === 'next/navigation') return { ...original.call(this, name, ...args), usePathname: () => '/dashboard' }
    return original.call(this, name, ...args)
  })
  const { middleware } = require('../middleware.ts')
  const { AppNav } = require('../components/layout/AppNav.tsx')
  const previous = process.env.APP_ENV
  t.after(() => { if (previous === undefined) delete process.env.APP_ENV; else process.env.APP_ENV = previous })
  async function destination(path) {
    const response = await middleware(new NextRequest('http://fixture.test' + path))
    const location = response.headers.get('location')
    return location ? new URL(location).pathname : response.status
  }
  process.env.APP_ENV = 'staging'
  for (const path of ['/dashboard', '/dashboard/venues', '/venues', '/events', '/venues/aces-high-saloon'])
    assert.equal(await destination(path), 200, path)
  assert.equal(await destination('/'), '/dashboard')
  assert.equal(await destination('/admin'), '/dashboard')
  const nav = await AppNav({ userId: 'user' })
  const markup = renderToStaticMarkup(nav)
  assert.match(markup, /href="\/dashboard\/venues"/)
  assert.doesNotMatch(markup, /href="\/admin"/)
  accepted = false
  assert.equal(await destination('/dashboard/venues'), '/terms/accept')
  accepted = true
  onboarded = false
  assert.equal(await destination('/dashboard/venues'), '/onboarding')
  onboarded = true
  signedIn = false
  assert.equal(await destination('/dashboard/venues'), '/')
  assert.equal(await destination('/venues/aces-high-saloon'), 200)
  signedIn = true
  process.env.APP_ENV = 'production'
  assert.equal(await destination('/dashboard/venues'), '/dashboard/profiles')
  assert.doesNotMatch(renderToStaticMarkup(await AppNav({ userId: 'user' })), /href="\/dashboard\/venues"/)
  isAdmin = true
  assert.equal(await destination('/admin'), 200)
  assert.equal(await destination('/dashboard/venues'), 200)
})
