export function accountDestination(path: string) {
  const [pathname, query] = path.split('?');
  if (!/^\/(bands|artists|venues|events)\/[a-zA-Z0-9_-]+$/.test(pathname)) return '/';
  const params = new URLSearchParams(query);
  const action = resumeAction(params.get('returnAction'));
  const date = resumeDate(params.get('date'));
  return pathname + '?selectProfile=1' + (action ? '&returnAction=' + action : '') + (action === 'booking' && date ? '&date=' + date : '');
}

export type PublicAction = 'chat' | 'booking' | 'apply' | 'follow' | 'claim';
export function resumeAction(value: unknown): PublicAction | undefined {
  if (value === 'chat' || value === 'booking' || value === 'apply' || value === 'follow' || value === 'claim') return value;
}
export function resumeDate(value: unknown) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined; }

export type PendingAuth = { attempt: string; destination: string; owner: string | null; kind: 'signup' | 'recovery' | 'signin' | 'link' };

export function matchesAuthAttempt(pending: PendingAuth | null, attempt: string, userId: string | null) {
  return !!pending && !!attempt && pending.attempt === attempt && pending.owner === userId;
}
