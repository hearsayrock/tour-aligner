import { staging } from './staging';
import type { ChatMessage } from '../../../src/lib/chat-message';

export type Profile = { kind: 'band' | 'venue'; id: string; name: string };
export type Bootstrap = { profiles: Profile[]; termsVersion: string | null };
export type Room = {
  id: string; title: string; venueName: string; date: string; startTime: string;
  status: 'draft' | 'active' | 'completed' | 'cancelled'; canChat: boolean; unread: boolean;
};
export type Conversation = {
  canChat: boolean;
  messages: ChatMessage[];
};

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function apiOrigin() {
  const configured = process.env.EXPO_PUBLIC_MOBILE_API_URL;
  if (!configured) throw new Error('Set the staging website address in the mobile environment.');
  const url = new URL(configured);
  const localDev = __DEV__ && url.protocol === 'http:' &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) &&
    /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !localDev)) throw new Error('Check the staging website address.');
  return url.origin;
}

type Session = NonNullable<Awaited<ReturnType<NonNullable<typeof staging>['auth']['getSession']>>['data']['session']>;
let refreshing: { token: string; promise: Promise<Session | null> } | null = null;

async function recoverSession(rejected: Session, endpoint: string) {
  const auth = staging!.auth;
  const current = (await auth.getSession()).data.session;
  if (!current || current.user.id !== rejected.user.id) {
    console.info(endpoint, '401: session ended or account changed');
    return null;
  }
  if (current.access_token !== rejected.access_token) {
    console.info(endpoint, '401: session already refreshed');
    return current;
  }
  if (refreshing?.token !== rejected.access_token) {
    const promise = auth.refreshSession().then(({ data, error }) => {
      console.info(endpoint, error ? `401: refresh failed (${error.status ?? 'no status'}, ${error.code && /^[a-z_]{1,60}$/.test(error.code) ? error.code : error.name}); request not retried` :
        data.session ? '401: session refreshed' : '401: refresh returned no session');
      if (error && (!error.status || error.status >= 500))
        throw new Error('Could not refresh your session. Check your connection and try again.');
      return data.session?.user.id === rejected.user.id ? data.session : null;
    }).finally(() => {
      if (refreshing?.token === rejected.access_token) refreshing = null;
    });
    refreshing = { token: rejected.access_token, promise };
  }
  return refreshing.promise;
}

export async function api<T>(userId: string | null, path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const url = new URL(`${apiOrigin()}/api/mobile/v1/${path}`);
  const endpoint = `${method} ${url.pathname}${url.searchParams.has('eventId') ? ' (event)' : ''}`;
  async function send(token?: string) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(url.toString(), {
        method, headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
        ...(body && { body: JSON.stringify(body) }), signal: controller.signal, redirect: 'error',
      });
      return { response, data: await response.json() };
    } catch {
      throw new Error('Could not reach the staging website. Check your connection and try again.');
    } finally { clearTimeout(timeout); }
  }
  if (userId === null) {
    const { response, data } = await send();
    if (!response.ok) throw new ApiError(response.status, data.error ?? 'Could not load this page.');
    return data;
  }
  let session = (await staging?.auth.getSession())?.data.session;
  if (!session || session.user.id !== userId) throw new ApiError(401, 'Sign in again to continue.');
  let result = await send(session.access_token);
  if (result.response.status === 401) {
    console.info(endpoint, 'HTTP 401; checking session refresh');
    session = await recoverSession(session, endpoint);
    if (!session) throw new ApiError(401, 'Sign in again to continue.');
    result = await send(session.access_token);
    console.info(endpoint, 'after refresh: HTTP', result.response.status);
  }
  if (!result.response.ok) throw new ApiError(result.response.status, result.data.error ?? 'Could not load this page.');
  return result.data;
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
