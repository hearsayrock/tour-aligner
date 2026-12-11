// Expo Go can deliver an app launch as the Metro origin while the native
// launch URL still contains the /--/ destination. Only reuse links for this
// development server and the app's known external entry points.
export function expoLaunchPath(raw: string | null | undefined, host: string) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['exp:', 'exps:', 'http:', 'https:'].includes(url.protocol) || url.host !== host || url.username || url.password) return null;
    const path = url.pathname.replace(/^\/--(?=\/)/, '');
    if (/^\/(bands|artists|venues|events)\/[a-zA-Z0-9_-]+\/?$/.test(path)) return path;
    if (path === '/auth-return') return path + url.search;
  } catch { /* A home-screen launch has no project URL. */ }
  return null;
}
