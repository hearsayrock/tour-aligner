import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { GET } from '../../../src/app/.well-known/apple-app-site-association/route.ts';
import { publicPagePath } from '../lib/public-page.ts';

const appConfig = createRequire(import.meta.url)('../app.config.ts').default;

test('the signed app and website associate the same identity, host and public page paths', async t => {
  const keys = ['IOS_APP_ID_PREFIX', 'IOS_BUNDLE_IDENTIFIER', 'EXPO_PUBLIC_WEBSITE_URL', 'EXPO_PUBLIC_MOBILE_API_URL'];
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  for (const key of keys) delete process.env[key];
  const config = { name: 'Fixture', slug: 'fixture' };
  assert.deepEqual(appConfig({ config }), config);
  assert.equal(GET().status, 404);
  process.env.IOS_BUNDLE_IDENTIFIER = 'test.example.app';
  process.env.EXPO_PUBLIC_MOBILE_API_URL = 'http://192.168.1.2:3100';
  assert.equal(appConfig({ config }).ios.associatedDomains, undefined);
  process.env.IOS_APP_ID_PREFIX = 'FAKE123456';
  process.env.EXPO_PUBLIC_WEBSITE_URL = 'https://public.example.test';
  const { ios } = appConfig({ config });
  assert.deepEqual(ios.associatedDomains, ['applinks:public.example.test']);
  const response = GET();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  const { applinks } = await response.json();
  const [{ appIDs, components }] = applinks.details;
  assert.deepEqual(appIDs, ['FAKE123456.' + ios.bundleIdentifier]);
  assert.deepEqual(components.slice(0, 2), [{ '?': '?*', exclude: true }, { '#': '?*', exclude: true }]);
  const routes = components.slice(2);
  for (const [i, kind] of ['artists', 'venues', 'events'].entries()) {
    const parent = publicPagePath(kind, 'artist-name').split('/').slice(0, 2).join('/');
    assert.deepEqual(routes.slice(i * 2, i * 2 + 2), [
      { '/': parent + '/*/*', exclude: true }, { '/': parent + '/?*' },
    ]);
  }
});
