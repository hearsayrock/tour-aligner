import { randomUUID } from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { staging, storage } from './staging';
import { accountDestination, matchesAuthAttempt, type PendingAuth } from './auth-return';

const pendingKey = 'ta-auth-attempt';
const recoveryKey = 'ta-password-recovery';
export async function recoveryDestination(userId: string) {
  const raw = await storage.getItem(recoveryKey);
  const record = raw ? JSON.parse(raw) : null;
  return record?.userId === userId ? accountDestination(record.destination) : null;
}
export const clearRecovery = () => storage.removeItem(recoveryKey);
export const providers = { google: 'Google', facebook: 'Facebook', apple: 'Apple' } as const;
export type Provider = keyof typeof providers;
export const clearPendingAuth = () => storage.removeItem(pendingKey);
export async function pendingDestination(attempt: string) {
  const raw = await storage.getItem(pendingKey);
  const pending: PendingAuth | null = raw ? JSON.parse(raw) : null;
  return pending?.attempt === attempt ? accountDestination(pending.destination) : '/';
}

export async function startAuth(kind: PendingAuth['kind'], path: string, owner: string | null = null) {
  const attempt = randomUUID();
  const record: PendingAuth = { attempt, kind, owner, destination: accountDestination(path) };
  await storage.setItem(pendingKey, JSON.stringify(record));
  return Linking.createURL('auth-return', { queryParams: { attempt } });
}

export async function providerAuth(provider: Provider, path: string, owner: string | null) {
  const redirectTo = await startAuth(owner ? 'link' : 'signin', path, owner);
  const options = { redirectTo, skipBrowserRedirect: true };
  const { data, error } = owner
    ? await staging!.auth.linkIdentity({ provider, options })
    : await staging!.auth.signInWithOAuth({ provider, options });
  if (error?.code === 'manual_linking_disabled') throw new Error('Linking another account is unavailable.');
  if (error) throw error;
  if (!data.url) throw new Error('Could not open the sign-in page.');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo.split('?')[0]);
  if (result.type !== 'success') return null;
  const returned = new URL(result.url);
  const expected = new URL(redirectTo);
  if (returned.protocol !== expected.protocol || returned.host !== expected.host || returned.pathname !== expected.pathname)
    throw new Error('This sign-in link is unavailable.');
  return { attempt: returned.searchParams.get('attempt') ?? '', code: returned.searchParams.get('code') ?? '',
    sb_flow_id: returned.searchParams.get('sb_flow_id') ?? '' };
}

export async function finishAuth(attempt: string, code: string, flowId: string) {
  const invalid = 'This link has expired or has already been used. Start again to get a new link.';
  const raw = await storage.getItem(pendingKey);
  const pending: PendingAuth | null = raw ? JSON.parse(raw) : null;
  const auth = staging!.auth;
  const current = (await auth.getSession()).data.session?.user.id ?? null;
  if (!pending || !code || !matchesAuthAttempt(pending, attempt, current)) throw new Error(invalid);
  const result = await auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  if (result.error && (!result.error.status || result.error.status >= 500))
    throw new Error('Could not verify this link. Check your connection and request a new link.');
  if (result.error || !result.data.user) throw new Error(invalid);
  if (pending.owner && pending.owner !== result.data.user.id) {
    await auth.signOut({ scope: 'local' });
    throw new Error('Sign in to the account you want to link.');
  }
  if (pending.kind === 'recovery')
    await storage.setItem(recoveryKey, JSON.stringify({ userId: result.data.user.id, destination: pending.destination }));
  await clearPendingAuth();
  return { ...pending, userId: result.data.user.id };
}
