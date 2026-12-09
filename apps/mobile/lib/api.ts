import { staging } from './staging';

export type Profile = { kind: 'band' | 'venue'; id: string; name: string };
export type Bootstrap = { profiles: Profile[]; termsVersion: string | null };
export type Room = {
  id: string; title: string; venueName: string; date: string; startTime: string;
  status: 'draft' | 'active' | 'completed' | 'cancelled'; canChat: boolean; unread: boolean;
};
export type Message = { id: string; sender: string; body: string; system: boolean; own: boolean };
export type Conversation = {
  canChat: boolean;
  messages: Message[];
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

export async function api<T>(userId: string, path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const origin = apiOrigin();
  const session = (await staging?.auth.getSession())?.data.session;
  if (!session || session.user.id !== userId) throw new ApiError(401, 'Sign in again to use Backstage.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${origin}/api/mobile/v1/${path}`, {
      method,
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      ...(body && { body: JSON.stringify(body) }),
      signal: controller.signal,
      redirect: 'error',
    });
    const data = await response.json();
    if (!response.ok) throw new ApiError(response.status, data.error ?? 'Could not load Backstage.');
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error('Could not reach the staging website. Check your connection and try again.');
  } finally { clearTimeout(timeout); }
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}
