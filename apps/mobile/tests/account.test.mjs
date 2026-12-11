import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import Module, { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { accountUpdates } from '../../../src/lib/mobile-account-settings.ts';
import { accountDestination, matchesAuthAttempt } from '../lib/auth-return.ts';

const require = createRequire(import.meta.url);
test('the installed mobile auth SDK hashes the verifier and restores it for a cold password reset', async () => {
  const { createClient } = require('@supabase/supabase-js');
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  let redirect, challenge, exchanges = 0;
  const uid = randomUUID();
  const fetch = async (input, init) => {
    const url = new URL(input), body = JSON.parse(init.body);
    assert.equal(url.origin, 'https://fixture.test');
    if (url.pathname.endsWith('/recover')) {
      assert.equal(body.code_challenge_method, 's256');
      challenge = body.code_challenge;
      redirect = new URL(url.searchParams.get('redirect_to'));
      return Response.json({});
    }
    assert.equal(url.searchParams.get('grant_type'), 'pkce');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.code_verifier));
    assert.equal(Buffer.from(digest).toString('base64url'), challenge);
    exchanges++;
    return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh', token_type: 'bearer',
      expires_in: 3600, user: { id: uid, aud: 'authenticated', app_metadata: {}, user_metadata: {} } });
  };
  const client = () => createClient('https://fixture.test', 'fixture', { global: { fetch }, auth: {
    flowType: 'pkce', persistSession: true, storage, autoRefreshToken: false, detectSessionInUrl: false,
  } });
  const first = client();
  const reset = await first.auth.resetPasswordForEmail('pilot@example.test', { redirectTo: 'touraligner-staging://auth-return?attempt=fixture' });
  assert.ifError(reset.error);
  assert.equal(redirect.searchParams.get('attempt'), 'fixture');
  const second = client();
  const flowId = redirect.searchParams.get('sb_flow_id');
  const complete = await second.auth.exchangeCodeForSession('test-code', flowId ? { flowId } : undefined);
  assert.ifError(complete.error); assert.equal(complete.data.user.id, uid);
  const replay = await second.auth.exchangeCodeForSession('test-code', flowId ? { flowId } : undefined);
  assert.ok(replay.error); assert.equal(exchanges, 1);
});

test('return links preserve local public actions and discard unexpected destinations or parameters', () => {
  assert.equal(accountDestination('/bands/mattrix?returnAction=booking&date=2026-12-18&extra=1'),
    '/bands/mattrix?selectProfile=1&returnAction=booking&date=2026-12-18');
  assert.equal(accountDestination('/venues/aces?returnAction=delete'), '/venues/aces?selectProfile=1');
  for (const invalid of ['https://test.invalid', '//test.invalid', '/dashboard', '/events/../']) assert.equal(accountDestination(invalid), '/');
  const pending = { attempt: 'one', owner: 'person-a' };
  assert.ok(matchesAuthAttempt(pending, 'one', 'person-a'));
  assert.ok(!matchesAuthAttempt(pending, 'one', 'person-b'));
  assert.ok(!matchesAuthAttempt(pending, 'two', 'person-a'));
  assert.ok(!matchesAuthAttempt(null, 'one', null));
});

test('settings accept only editable fields, owned upload paths and roles available in this rollout', () => {
  const prefix = 'https://example.test/avatars/person-a/';
  for (const patch of [{ email: 'changed' }, { is_admin: true }, { userId: 'other' }, { primary_role: 'venue' },
    { avatar_url: prefix + '../other/avatar-one.jpg' }, { notif_marketing: 'yes' }])
    assert.equal(accountUpdates(patch, false, prefix), null);
  assert.deepEqual(accountUpdates({ primary_role: 'both', phone: '', full_name: ' Artist ', notif_marketing: false,
    avatar_url: prefix + 'avatar-one.jpg' }, true, prefix), {
    primary_role: 'both', phone: null, full_name: 'Artist', notif_marketing: false, avatar_url: prefix + 'avatar-one.jpg',
  });
});

test('cold auth callbacks resume once, require the originating account for linking, and handle expired recovery', async t => {
  const store = new Map();
  const storage = { getItem: async k => store.get(k), setItem: async (k, v) => store.set(k, v), removeItem: async k => store.delete(k) };
  let owner = null, nextUser = 'same-user', expired = false, exchanges = 0, browserResult = 'success';
  const providers = [];
  const auth = {
    getSession: async () => ({ data: { session: owner ? { user: { id: owner } } : null } }),
    exchangeCodeForSession: async (code, options) => {
      exchanges++; assert.equal(code, 'fixture-code'); assert.deepEqual(options, { flowId: 'fixture-flow' });
      if (expired) return { error: Object.assign(Error('expired'), { status: 400 }) };
      owner = nextUser; return { data: { user: { id: owner } } };
    },
    linkIdentity: async input => { providers.push(['link', input.provider]); return { data: { url: input.options.redirectTo } }; },
    signInWithOAuth: async input => { providers.push(['signin', input.provider]); return { data: { url: input.options.redirectTo } }; },
    signOut: async () => { owner = null; },
  };
  const path = '../lib/native-auth.ts';
  const original = Module._load;
  t.mock.method(Module, '_load', function(name, ...args) {
    if (name === 'expo-crypto') return { randomUUID };
    if (name === 'expo-linking') return { createURL: (path, { queryParams }) => 'touraligner-staging://' + path + '?' + new URLSearchParams(queryParams) };
    if (name === 'expo-web-browser') return { openAuthSessionAsync: async url => ({ type: browserResult, url: url + '&code=fixture-code&sb_flow_id=fixture-flow' }) };
    if (name === './staging') return { staging: { auth }, storage };
    return original.call(this, name, ...args);
  });
  let lib = require(path);
  const url = await lib.startAuth('recovery', '/bands/mattrix?returnAction=chat');
  const attempt = new URL(url).searchParams.get('attempt');
  delete require.cache[require.resolve(path)];
  lib = require(path);
  expired = true;
  await assert.rejects(lib.finishAuth(attempt, 'fixture-code', 'fixture-flow'), /expired/);
  assert.match(await lib.pendingDestination(attempt), /returnAction=chat/);
  expired = false;
  const valid = await lib.startAuth('recovery', '/bands/mattrix?returnAction=chat');
  const fresh = new URL(valid).searchParams.get('attempt');
  await assert.rejects(lib.finishAuth(attempt, 'fixture-code', 'fixture-flow'), /expired/);
  assert.equal((await lib.finishAuth(fresh, 'fixture-code', 'fixture-flow')).kind, 'recovery');
  assert.match(await lib.recoveryDestination('same-user'), /returnAction=chat/);
  assert.equal(await lib.recoveryDestination('another-user'), null);
  await lib.clearRecovery();
  assert.equal(await lib.recoveryDestination('same-user'), null);
  await assert.rejects(lib.finishAuth(fresh, 'fixture-code', 'fixture-flow'), /already been used/);
  assert.equal(exchanges, 2);
  for (const provider of ['google', 'facebook', 'apple']) {
    const result = await lib.providerAuth(provider, '/', owner);
    const linked = await lib.finishAuth(result.attempt, result.code, result.sb_flow_id);
    assert.equal(linked.userId, 'same-user');
  }
  assert.deepEqual(providers.map(call => call[0]), ['link', 'link', 'link']);
  const mismatch = await lib.providerAuth('apple', '/', owner);
  nextUser = 'other-user';
  await assert.rejects(lib.finishAuth(mismatch.attempt, mismatch.code, mismatch.sb_flow_id), /account you want to link/);
  assert.equal(owner, null);
  browserResult = 'cancel';
  assert.equal(await lib.providerAuth('google', '/', null), null);
  assert.deepEqual(providers.at(-1), ['signin', 'google']);
});

test('account and setup routes enforce the session, Terms, person scope and retry a pending venue claim', async t => {
  const uid = randomUUID(), id = randomUUID();
  const original = Module._load;
  t.mock.method(Module, '_load', function(name, ...args) { return name === 'server-only' ? {} : original.call(this, name, ...args); });
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://zdfmylywoewtncrnqvod.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'fixture';
  process.env.APP_ENV = 'production';
  const settings = require('../../../src/app/api/mobile/v1/account/route.ts');
  const setup = require('../../../src/app/api/mobile/v1/setup/route.ts');
  let terms = false, claimed = false, writes = 0, venueCreated = false, hasProfile = true;
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const url = new URL(input), q = url.searchParams, table = url.pathname.split('/').at(-1);
    const body = options.body && JSON.parse(options.body);
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer test-user');
    if (table === 'user') return Response.json({ id: uid, email: 'artist@example.test', aud: 'authenticated' });
    if (table === 'legal_document_acceptances') return Response.json(terms ? [{ id }] : []);
    if (table === 'profiles') {
      assert.equal(q.get('id'), 'eq.' + uid);
      if (options.method === 'PATCH') { assert.deepEqual(body, { phone: '555' }); writes++; }
      return Response.json({ id: uid, is_admin: false, bands: hasProfile ? [{ id }] : [], venues: [], full_name: 'Artist' });
    }
    if (table === 'create_studio_artist') {
      assert.equal(body.entity, id);
      assert.equal(body.artist_name, 'First Artist');
      return Response.json('first-artist');
    }
    if (table === 'venues') {
      if (options.method === 'POST') {
        assert.equal(body.slug, 'venue'); assert.equal(body.id, id); assert.equal(body.claimed_by_user_id, undefined);
        if (venueCreated) return Response.json({ code: '23505', message: 'duplicate' }, { status: 409 });
        venueCreated = true;
        return new Response(null, { status: 201 });
      }
      return Response.json([{ id, claimed_by_user_id: null }]);
    }
    if (table === 'venue_claims') {
      if (options.method === 'POST') {
        assert.deepEqual(body, { venue_id: id, user_id: uid, status: 'pending' });
        if (claimed) return Response.json({ code: '23505', message: 'duplicate' }, { status: 409 });
        claimed = true; return new Response(null, { status: 201 });
      }
      assert.equal(q.get('user_id'), 'eq.' + uid); assert.equal(q.get('status'), 'eq.pending');
      return Response.json([{ id }]);
    }
    throw Error('Unexpected test call ' + table);
  });
  const request = (body, auth = true) => new Request('http://fixture.test', { method: body ? 'POST' : 'GET',
    headers: auth ? { Authorization: 'Bearer test-user' } : {}, ...(body && { body: JSON.stringify(body) }) });
  for (const route of [settings, setup]) {
    assert.equal((await route.GET(request(null, false))).status, 401);
    assert.equal((await route.POST(request({}))).status, 428);
  }
  terms = true;
  assert.equal((await (await settings.GET(request())).json()).email, 'artist@example.test');
  assert.equal((await settings.POST(request({ phone: ' 555 ' }))).status, 200);
  assert.equal((await settings.POST(request({ is_admin: true }))).status, 400);
  assert.equal(writes, 1);
  const venue = { operation: 'venue', id, name: 'Venue', city: 'City', state: 'UT' };
  assert.equal((await setup.POST(request(venue))).status, 403);
  const artist = { operation: 'artist', id, name: 'First Artist', artistType: 'solo', city: '', state: '' };
  for (let n = 0; n < 2; n++) assert.deepEqual(await (await setup.POST(request(artist))).json(), { profile: { kind: 'band', id, name: artist.name } });
  for (let n = 0; n < 2; n++) assert.deepEqual(await (await setup.POST(request({ operation: 'claim', id }))).json(), { pending: true });
  process.env.APP_ENV = 'staging';
  hasProfile = false;
  assert.equal((await setup.POST(request(venue))).status, 403);
  hasProfile = true; claimed = false;
  for (let n = 0; n < 2; n++) assert.deepEqual(await (await setup.POST(request(venue))).json(), { pending: true });
  assert.ok(venueCreated && claimed);
});
