import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Module, { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { publicPagePath } from '../lib/public-page.ts';

// Run with the repository's TypeScript-aware test runner. All HTTP is intercepted.
const require = createRequire(import.meta.url);
const uid = randomUUID(), host = randomUUID(), secondVenue = randomUUID(), artist = randomUUID();
const declined = randomUUID(), invited = randomUUID(), stranger = randomUUID(), eventId = randomUUID();
const target = randomUUID(), genre = randomUUID();
const paths = new Set();
const originalEnv = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY };
let publicPages, discovery, shows, chats, isPublic = true, publishedLineup = false, terms = true, following = false;
const threadId = randomUUID(), chatMessageId = randomUUID(), chatTime = '2026-12-10T15:30:45.123456Z';
let pending = false, venueArchived = false, venueHasRead = false, threadStatus = 'pending';
let chatAction = 'created', chatSends = 0, lastSearch, calls = [];
const selected = { host, artist, declined, invited, stranger, secondVenue };
function request(id, params = {}, body, authenticated = true) {
  const query = new URLSearchParams({ kind: [host, secondVenue].includes(id) ? 'venue' : 'band', profileId: id, ...params });
  return new Request('http://fixture.test/?' + query, { method: body ? 'POST' : 'GET',
    headers: authenticated ? { Authorization: 'Bearer fixture' } : {}, ...(body && { body: JSON.stringify(body) }) });
}
function mockHTTP(input, options) {
  const url = new URL(input), q = url.searchParams, table = url.pathname.split('/').at(-1);
  assert.equal(url.origin, 'https://zdfmylywoewtncrnqvod.supabase.co');
  const body = options.body && JSON.parse(options.body);
  const json = (value, headers) => Response.json(value, { headers });
  const single = value => json(new Headers(options.headers).get('accept')?.includes('vnd.pgrst.object') ? value : value ? [value] : []);
  calls.push({ table, q, body, bearer: new Headers(options.headers).get('authorization') });
  if (table === 'user') return json({ id: uid, aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} });
  if (table === 'legal_document_acceptances') return single(terms ? { id: uid } : null);
  if (table === 'genres') return json([{ id: genre, name: 'Punk' }]);
  if (q.has('user_id') || q.get('claimed_by_user_id') === 'eq.' + uid) {
    const id = q.get('id').slice(3);
    return single(Object.values(selected).includes(id) ? { id, name: 'Selected', slug: 'selected' } : null);
  }
  if (table === 'events') {
    const row = { id: eventId, title: 'Soundcheck', slug: 'soundcheck', status: 'active', venue_id: host,
      event_date: '2026-12-18', start_time: '19:30', attendee_capacity: 200, description: 'Published description',
      artist_need_description: 'Openers', venues: { name: 'Aces High Saloon', location_city: 'Salt Lake City', location_state: 'UT' },
      event_genres: [{ genres: { id: genre, name: 'Punk' } }], is_public: isPublic, lineup_published: publishedLineup, is_accepting_artists: true,
      event_artist_memberships: [{ band_id: artist, status: 'accepted' }, { band_id: declined, status: 'declined' }, { band_id: invited, status: 'invited' }] };
    if (q.get('slug') === 'eq.studio-event') row.page_layout = { studio: {
      preset: 'paper', accent: '#443355', layout: 'top', coverOpacity: 72, focus: '20% 80%',
      fonts: { name: 'pirata-one', heading: 'anton', body: 'inter' }, tabs: ['home', 'about'],
    } };
    if (q.has('slug')) return single(isPublic && q.get('is_public') === 'eq.true' ? row : null);
    return q.has('id') ? single(row) : json([row]);
  }
  if (table === 'get_public_event_lineup') return json([{ artist_name: 'Published lineup' }]);
  if (table === 'search_artist_directory') { lastSearch = body; return json([{ band_id: target }], { 'Content-Range': '0-0/1' }); }
  if (table === 'bands' || table === 'venues') {
    if (q.get('id')?.startsWith('in.') && q.get('select')?.includes('profile_photo_url') && !q.has('is_active'))
      return json([{ id: table === 'bands' ? artist : host, name: table === 'bands' ? 'Artist' : 'Venue', slug: 'profile',
        profile_photo_url: table === 'bands' ? 'https://fixture.test/artist.jpg' : null }]);
    const row = { id: target, name: 'Artist or venue', slug: 'public-page', location_city: 'Austin', location_state: 'TX', claimed_by_user_id: null };
    if (q.has('slug')) {
      if (q.get('is_active') !== 'eq.true' || q.get(table === 'bands' ? 'page_published' : 'is_unlisted') !==
          (table === 'bands' ? 'eq.true' : 'eq.false') || q.get('slug') === 'eq.hidden') return single(null);
      if (table === 'venues' && q.get('slug') === 'eq.studio-venue') return single({ ...row,
        claimed_by_user_id: 'private owner', venue_genres: [{ genres: { name: 'Rock' } }, { genres: { name: 'Blues' } }],
        profile_theme: { studio: { preset: 'desert', layout: 'cover', coverOpacity: 30, treatment: 'tinted',
          cover: '/touraligner/samples/paper.svg',
          accent: '#448855', focus: 'frame 5 6 50 70', tabs: ['home'] } } });
      if (table === 'bands' && q.get('slug') === 'eq.studio-artist') return single({ ...row,
        name: 'Night Shift', artist_type: 'solo', set_length_min: 55, touring_radius: 'international',
        band_genres: [{ genres: { name: 'Punk' } }, { genres: { name: 'Blues' } }],
        profile_theme: { studio: { preset: 'paper', accent: '#4477bb', focus: 'frame 0 0 50 50', layout: 'right',
          cover: 'https://example.org/photo.jpg',
          treatment: 'mono', coverOpacity: 64, fonts: { name: 'pirata-one', body: 'inter', heading: 'anton' },
          tabs: ['home', 'shows'], songs: [{ title: 'Hidden track' }], story: 'Hidden story' } } });
      return single({ ...row, band_genres: [], venue_genres: [], profile_theme: {
        studio: { tabs: q.get('slug') === 'eq.limited' ? ['home'] : ['home', 'about', 'shows'] },
      }, description: 'Public bio', user_id: 'private owner', private_notes: 'not public' });
    }
    if (q.get('id')?.startsWith('eq.')) return single(q.get('id') === 'eq.' + target ? (table === 'bands' ? { slug: row.slug } : row) : null);
    return json([row], { 'Content-Range': '0-0/1' });
  }
  if (table === 'event_artist_memberships') {
    const id = q.get('band_id')?.slice(3);
    const status = { [artist]: 'accepted', [declined]: 'declined', [invited]: 'invited' }[id];
    return single(status && { band_id: id, status });
  }
  if (table === 'profile_page_blocks' || table === 'band_show_dates') return json([]);
  if (table === 'bookings') return json([{ id: 'private billing', event_id: eventId,
    events: { is_public: true, lineup_published: false, status: 'active' } }]);
  if (table === 'band_lyrics') return json([{ id: 'lyric', title: 'Track', body: 'Lyrics' }]);
  if (table === 'artist_follows') {
    if (options.method === 'POST') {
      assert.deepEqual(body, { follower_band_id: artist, followed_band_id: target });
      following = true;
    } else if (options.method === 'DELETE') {
      assert.equal(q.get('follower_band_id'), 'eq.' + artist);
      assert.equal(q.get('followed_band_id'), 'eq.' + target);
      following = false;
    } else return json(following ? [{ followed_band_id: target }] : []);
    return new Response(null, { status: 204 });
  }
  if (table === 'private_chat_threads' && q.has('or')) {
    const filter = q.get('or');
    if (![host, artist].some(id => filter.includes(id))) return json([]);
    if (venueArchived && filter.includes('participant_two_id.eq.' + host + ',participant_two_archived_at.is.null')) return json([]);
    return json([{ id: threadId, status: threadStatus, control_version: 7, participant_two_archived_at: venueArchived ? chatTime : null,
      participant_one_kind: 'band', participant_one_id: artist,
      participant_two_kind: 'venue', participant_two_id: host, requested_by_kind: 'band', requested_by_id: artist,
      last_message_at: chatTime, participant_one_last_read_at: chatTime, participant_two_last_read_at: venueHasRead ? chatTime : null,
      private_chat_messages: [{ body: 'Intro' }] }]);
  }
  if (table === 'private_chat_threads') return json(pending ? [{ participant_one_id: artist, participant_two_id: target }] : []);
  if (table === 'private_chat_messages') return json([{ id: chatMessageId, sender_profile_kind: 'band', sender_profile_id: artist,
    body: 'Intro', kind: 'request', created_at: chatTime }]);
  if (['read_private_chat_message', 'review_mobile_private_chat', 'manage_private_chat'].includes(table))
    return new Response(null, { status: 204 });
  if (table === 'send_mobile_private_chat') {
    if (body.p_thread_id) return json(threadId);
    assert.equal(body.p_actor_id, artist);
    assert.equal(body.p_target_id, target);
    assert.match(body.p_request_id, /^[0-9a-f-]{36}$/);
    if (chatAction === 'incoming_pending') return Response.json({ code: 'P0001', message: 'Review the incoming request in Chats before sending.' }, { status: 400 });
    if (chatAction === 'existing') chatSends++;
    return json(target);
  }
  throw Error('Unexpected fixture request ' + table);
}
before(t => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://zdfmylywoewtncrnqvod.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'fixture-anon';
  const originalLoad = Module._load;
  t.mock.method(Module, '_load', function(name, ...args) {
    if (name === 'server-only') return {};
    if (name === 'next/cache') return { revalidatePath: p => paths.add(p) };
    return originalLoad.call(this, name, ...args);
  });
  t.mock.method(globalThis, 'fetch', mockHTTP);
  discovery = require('../../../src/app/api/mobile/v1/discovery/route.ts');
  publicPages = require('../../../src/app/api/mobile/v1/public-pages/route.ts');
  shows = require('../../../src/app/api/mobile/v1/shows/route.ts');
  chats = require('../../../src/app/api/mobile/v1/chats/route.ts');
});
after(() => {
  for (const [key, value] of Object.entries({ NEXT_PUBLIC_SUPABASE_URL: originalEnv.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: originalEnv.key })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});
test('both endpoints require a session, current Terms and ownership', async () => {
  for (const route of [discovery, shows, chats]) {
    assert.equal((await route.GET(request(artist, {}, null, false))).status, 401);
    terms = false;
    assert.equal((await route.GET(request(artist))).status, 428);
    terms = true;
    assert.equal((await route.GET(request(randomUUID()))).status, 403);
  }
});
test('private inbox and history enforce the selected participant and retain unread state until a visible read', async () => {
  calls = [];
  const list = async id => (await (await chats.GET(request(id))).json()).chats;
  assert.deepEqual(await list(secondVenue), []);
  assert.deepEqual(await list(host), [{ id: threadId, partner: 'Artist', partnerPhoto: 'https://fixture.test/artist.jpg', incoming: true, status: 'pending',
    archived: false, canUnblock: false, controlVersion: 7, unread: true, preview: 'Intro', requestAt: chatTime }]);
  assert.equal((await list(artist))[0].incoming, false);
  assert.equal((await list(artist))[0].partnerPhoto, null);
  assert.equal((await list(artist))[0].unread, false);
  assert.equal((await chats.GET(request(secondVenue, { threadId }))).status, 404);
  assert.equal((await chats.GET(request(host, { threadId, before: 'invalid' }))).status, 400);
  assert.ok(!calls.some(c => c.table === 'private_chat_messages'));
  const history = await (await chats.GET(request(host, { threadId }))).json();
  assert.deepEqual(history.messages, [{ id: chatMessageId, sender: 'Artist', own: false, system: false, body: 'Intro', created_at: chatTime }]);
  assert.ok(!calls.some(c => c.table === 'read_private_chat_message'));
  const read = await chats.POST(request(host, {}, { operation: 'read', threadId, messageId: chatMessageId }));
  assert.equal(read.status, 200);
  assert.deepEqual(calls.at(-1).body, { p_thread_id: threadId, p_actor_kind: 'venue', p_actor_id: host, p_message_id: chatMessageId });
});
test('archived chats stay unread, count only in the active inbox after restoration, and belong to one profile', async () => {
  const inbox = async (id, folder) => (await chats.GET(request(id, { folder }))).json();
  calls = [];
  venueArchived = true;
  try {
    assert.deepEqual(await inbox(host, 'active'), { chats: [], unreadCount: 0 });
    const archived = await inbox(host, 'archived');
    assert.equal(archived.chats[0].unread, true);
    assert.equal(archived.chats[0].archived, true);
    assert.equal(archived.unreadCount, 0);
    assert.equal((await inbox(artist, 'active')).chats.length, 1);
    assert.deepEqual((await inbox(artist, 'archived')).chats, []);
    assert.deepEqual((await inbox(secondVenue, 'archived')).chats, []);
    assert.ok(!calls.some(c => c.table === 'read_private_chat_message'));
  } finally { venueArchived = false; }
  assert.equal((await inbox(host, 'active')).unreadCount, 1);
});
test('chat controls pass the selected identity and observed version to the database', async () => {
  for (const operation of ['archive', 'unarchive', 'block', 'unblock']) {
    const post = fields => chats.POST(request(host, {}, { operation, threadId, actorId: secondVenue, ...fields }));
    assert.equal((await post({})).status, 400);
    assert.equal((await post({ controlVersion: 7, note: 'Optional' })).status, 200);
    assert.equal(calls.at(-1).table, 'manage_private_chat');
    assert.deepEqual(calls.at(-1).body, { p_thread_id: threadId, p_actor_kind: 'venue', p_actor_id: host,
      p_version: 7, p_action: operation, p_note: operation === 'block' ? 'Optional' : null });
  }
});
test('Dashboard counts active threads with unread activity or an incoming decision once for the selected profile', async () => {
  const count = async id => (await (await chats.GET(request(id, { view: 'attention' }))).json()).count;
  calls = [];
  try {
    assert.equal(await count(host), 1, 'unread incoming request counts once');
    assert.equal(await count(artist), 0, 'sent request has no action for the sender');
    assert.equal(await count(secondVenue), 0, 'other profile on the account');
    venueHasRead = true;
    assert.equal(await count(host), 1, 'read request still needs a decision');
    threadStatus = 'accepted';
    assert.equal(await count(host), 0);
    venueHasRead = false;
    assert.equal(await count(host), 1, 'new message in accepted chat');
    venueArchived = true;
    assert.equal(await count(host), 0);
    const threadQueries = calls.filter(c => c.table === 'private_chat_threads');
    assert.ok(threadQueries.every(c => c.q.get('or').includes('participant_one_archived_at.is.null') &&
      c.q.get('or').includes('participant_two_archived_at.is.null') && !c.q.get('select').includes('private_chat_messages')));
    assert.ok(!calls.some(c => ['private_chat_messages', 'read_private_chat_message'].includes(c.table)));
  } finally { venueHasRead = false; venueArchived = false; threadStatus = 'pending'; }
});
test('native request decisions and replies use the selected profile, observed request version and client send ID', async () => {
  const post = payload => chats.POST(request(host, {}, { ...payload, threadId, actorId: secondVenue }));
  for (const decision of ['accept', 'deny', 'deny_and_block']) {
    assert.equal((await post({ operation: 'review', decision, note: 'Tuesday works', requestAt: chatTime })).status, 200);
    assert.deepEqual(calls.at(-1).body, { p_thread_id: threadId, p_actor_kind: 'venue', p_actor_id: host,
      p_request_at: chatTime, p_action: decision, p_note: 'Tuesday works' });
  }
  assert.equal((await post({ operation: 'review', decision: 'accept', note: '' })).status, 400);
  const requestId = randomUUID();
  assert.equal((await post({ operation: 'reply', body: ' Hello ', requestId })).status, 200);
  assert.deepEqual(calls.at(-1).body, { p_thread_id: threadId, p_actor_kind: 'venue', p_actor_id: host, p_request_id: requestId, p_body: 'Hello' });
  assert.equal((await post({ operation: 'reply', body: 'Hello' })).status, 400);
});
test('Event overview and Backstage capabilities follow the selected membership on a shared login', async () => {
  for (const [id, backstage, membership] of [[host, 'room', null], [artist, 'room', 'Accepted'], [declined, null, 'Declined'],
    [invited, 'invitation', 'Invited'], [stranger, null, null], [secondVenue, null, null]]) {
    const res = await shows.GET(request(id, { eventId }));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.backstage, backstage);
    assert.equal(data.membership, membership);
    assert.equal(data.canApply, id === stranger);
    assert.equal(data.publicSlug, 'soundcheck');
    assert.equal(data.lineup, null);
    assert.ok(!('event_artist_memberships' in data));
    assert.ok(!('logistics' in data));
  }
  assert.ok(!calls.some(c => ['get_public_event_lineup', 'event_logistics', 'backstage_messages'].includes(c.table)));
  publishedLineup = true;
  assert.deepEqual((await (await shows.GET(request(declined, { eventId }))).json()).lineup, ['Published lineup']);
  publishedLineup = false;
  isPublic = false;
  assert.equal((await shows.GET(request(declined, { eventId }))).status, 404);
  assert.equal((await shows.GET(request(secondVenue, { eventId }))).status, 404);
  assert.equal((await (await shows.GET(request(invited, { eventId }))).json()).publicSlug, null);
  isPublic = true;
});
test('directories reuse website filters and send only visible fields to the phone', async () => {
  const browse = async (id, params) => {
    const res = await discovery.GET(request(id, params));
    assert.equal(res.status, 200);
    return res.json();
  };
  const filters = { directory: 'artists', tab: 'following', q: 'Austin', genre, artistType: 'duo', radius: 'local' };
  const results = await browse(artist, filters);
  assert.equal(results.entries[0].following, false);
  assert.deepEqual(lastSearch, { p_artist_id: artist, p_view: 'following', p_query: 'Austin', p_genre_id: genre, p_radius: 'local', p_artist_type: 'duo' });
  assert.ok(calls.some(c => c.table === 'bands' && c.q.get('page_published') === 'eq.true' && c.q.get('is_active') === 'eq.true'));
  assert.equal((await browse(host, filters)).entries[0].following, undefined);
  assert.equal(lastSearch.p_view, 'all');
  const venues = await browse(artist, { directory: 'venues', location: 'Austin, TX', capacity: 'small', age: 'all_ages' });
  assert.equal(venues.entries[0].canContact, false);
  assert.equal(venues.entries[0].claimed_by_user_id, undefined);
  assert.ok(calls.some(c => c.table === 'venues' && c.q.get('is_unlisted') === 'eq.false' && c.q.get('capacity') === 'lt.150' && c.q.get('location_state') === 'ilike.TX'));
  assert.equal((await browse(artist, { directory: 'events', q: 'saloon', genre })).entries[0].slug, 'soundcheck');
  assert.equal((await browse(artist, { directory: 'events', q: 'unrelated' })).entries.length, 0);
  assert.ok(calls.some(c => c.table === 'events' && c.q.get('is_public') === 'eq.true' && c.q.get('is_accepting_artists') === 'eq.true' && c.q.has('event_date')));
});
test('follow and unfollow use the selected artist and invalidate the website', async () => {
  const write = (id, dest, value) => discovery.POST(request(id, {}, { operation: 'follow', targetKind: 'band', targetId: dest, following: value }));
  for (const [id, dest, status] of [[host, target, 400], [artist, artist, 400], [artist, randomUUID(), 404]])
    assert.equal((await write(id, dest, true)).status, status);
  for (const value of [true, true, false]) {
    assert.equal((await write(artist, target, value)).status, 200);
    assert.equal(following, value);
    const data = await (await discovery.GET(request(artist, { directory: 'artists' }))).json();
    assert.equal(data.entries[0].following, value);
  }
  assert.ok(paths.has('/dashboard/bands') && paths.has('/bands/public-page'));
});
test('contact honors existing and incoming chats, self and unclaimed venues', async () => {
  pending = true;
  const listed = await (await discovery.GET(request(artist, { directory: 'artists' }))).json();
  assert.equal(listed.entries[0].canContact, false);
  pending = false;
  const send = (kind, id) => discovery.POST(request(artist, {}, { operation: 'contact', message: 'Hello', targetKind: kind, targetId: id }));
  assert.equal((await send('band', artist)).status, 400);
  assert.equal((await send('venue', target)).status, 400);
  chatAction = 'created';
  assert.equal((await send('band', target)).status, 200);
  chatAction = 'incoming_pending';
  assert.equal((await send('band', target)).status, 409);
  chatAction = 'existing';
  assert.equal((await send('band', target)).status, 200);
  assert.equal(chatSends, 1);
});
test('shared pages use public web routes without profile, invite, or Backstage parameters', () => {
  for (const [directory, prefix] of [['artists', 'bands'], ['venues', 'venues'], ['events', 'events']])
    assert.equal(publicPagePath(directory, 'my show?view=backstage'), '/' + prefix + '/my%20show%3Fview%3Dbackstage');
  assert.throws(() => publicPagePath('events', '..'));
});

test('native artist pages use the app identity for actions and visitor permissions for published content', async () => {
  const read = (id, slug, signedIn = true) => publicPages.GET(request(id, { directory: 'artists', slug }, null, signedIn));
  calls = [];
  const guest = await (await read(artist, 'public-page', false)).json();
  assert.equal(guest.name, 'Artist or venue');
  assert.equal(guest.following, undefined);
  assert.equal(guest.canContact, false);
  assert.deepEqual(guest.shows, []);
  assert.equal(guest.lyrics[0].title, 'Track');
  assert.ok(!('user_id' in guest) && !('private_notes' in guest));
  assert.ok(calls.every(c => c.bearer === 'Bearer fixture-anon'));
  calls = [];
  const member = await (await read(artist, 'public-page')).json();
  assert.equal(member.following, false);
  assert.equal(member.canContact, true);
  assert.ok(calls.some(c => c.table === 'artist_follows' && c.bearer === 'Bearer fixture'));
  assert.ok(calls.filter(c => c.q.has('slug') || c.table === 'band_lyrics').every(c => c.bearer === 'Bearer fixture-anon'));
  const venueViewer = await (await read(host, 'public-page')).json();
  assert.equal(venueViewer.following, undefined);
  assert.equal((await read(randomUUID(), 'public-page')).status, 403);
  const limited = await (await read(host, 'limited')).json();
  assert.deepEqual(limited.tabs, ['home']);
  assert.deepEqual(limited.lyrics, []);
  assert.equal(limited.description, '');
});
test('native pages hide unpublished destinations and preserve selected event membership on shared links', async () => {
  for (const directory of ['artists', 'venues']) {
    assert.equal((await publicPages.GET(request(artist, { directory, slug: 'hidden' }))).status, 404);
  }
  const event = (id, signedIn = true) => publicPages.GET(request(id, { directory: 'events', slug: 'soundcheck' }, null, signedIn));
  for (const [id, signedIn, membership, backstage, apply] of [
    [host, false, undefined, false, false], [host, true, undefined, true, false],
    [declined, true, 'Declined', false, false], [artist, true, 'Accepted', true, false],
    [invited, true, 'Invited', true, false], [stranger, true, undefined, false, true],
  ]) {
    const res = await event(id, signedIn);
    assert.equal(res.status, 200);
    const item = await res.json();
    assert.deepEqual([item.membership, item.backstage, item.canApply], [membership, backstage, apply]);
    assert.deepEqual(item.lineup, []);
    assert.ok(!item.tabs.includes('lineup') && !('event_artist_memberships' in item) && !('logistics' in item));
  }
  isPublic = false;
  try { assert.equal((await event(host)).status, 404); } finally { isPublic = true; }
});

test('a public artist page carries the Studio phone design without hidden sections or actions', async () => {
  const res = await publicPages.GET(request(artist, { directory: 'artists', slug: 'studio-artist' }, null, false));
  assert.equal(res.status, 200);
  const { artist: design, tabs, songs, story, following, cover } = await res.json();
  assert.equal(cover, 'https://example.org/photo.jpg');
  assert.deepEqual(design.words, ['Night', 'Shift']);
  assert.equal(design.kicker, 'Solo artist · Austin, TX');
  assert.deepEqual(design.chips, ['Blues', 'Punk', '55 min set', 'International']);
  assert.deepEqual(design.fonts, { name: 'pirata-one', body: 'inter', heading: 'anton' });
  assert.equal(design.nameFit, 5 * 0.5 * 0.81);
  assert.deepEqual([design.light, design.solo, design.layout, design.focus, design.treatment, design.opacity],
    [true, true, 'right', 'frame 0 0 50 50', 'mono', 0.64]);
  assert.equal(design.palette.accent, '#4477bb');
  assert.deepEqual([tabs, songs, story, following], [['home', 'shows'], [], '', undefined]);
  assert.ok(!JSON.stringify(design).includes('Hidden'));
});


test('venue Studio projects its saved look and published tabs for visitors', async () => {
  const res = await publicPages.GET(request(artist, { directory: 'venues', slug: 'studio-venue' }, null, false));
  assert.equal(res.status, 200);
  const { studio, tabs, genres, claimedVenue, canContact, calendar, claimed_by_user_id, cover } = await res.json();
  assert.equal(cover, '/api/mobile/v1/studio-art/paper.webp');
  assert.equal(studio.kicker, 'Venue');
  assert.equal(studio.place, 'Austin, TX');
  assert.deepEqual([studio.light, studio.layout, studio.opacity, studio.treatment, studio.palette.accent, studio.focus],
    [false, 'cover', 0.30, 'tinted', '#448855', 'frame 5 6 50 70']);
  assert.deepEqual([tabs, genres, calendar], [['home'], ['Blues', 'Rock'], []]);
  assert.deepEqual([claimedVenue, canContact, claimed_by_user_id], [true, false, undefined]);
});

test('event Studio uses the venue, show date and saved fonts while keeping applications and Backstage profile-specific', async () => {
  const res = await publicPages.GET(request(host, { directory: 'events', slug: 'studio-event' }, null, false));
  assert.equal(res.status, 200);
  const page = await res.json();
  assert.equal(page.cover, '/api/mobile/v1/studio-art/paper.webp');
  assert.equal(page.studio.kicker, 'Dec 18, 2026');
  assert.equal(page.studio.place, 'Aces High Saloon · Salt Lake City, UT');
  assert.deepEqual([page.studio.layout, page.studio.focus, page.studio.opacity, page.studio.palette.accent], ['top', '20% 80%', 0.72, '#443355']);
  assert.deepEqual(page.studio.fonts, { name: 'pirata-one', heading: 'anton', body: 'inter' });
  assert.deepEqual(page.facts.slice(0, 2).map(f => f.value), ['2026-12-18', '19:30']);
  assert.deepEqual([page.tabs, page.acceptingApplications, page.canApply, page.backstage], [['home', 'about'], true, false, false]);
});
