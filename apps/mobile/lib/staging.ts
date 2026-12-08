// Pin the Week 1 preview to the linked staging project, including on physical devices.
const healthUrl = 'https://zdfmylywoewtncrnqvod.supabase.co/auth/v1/health';

export async function checkStaging(signal: AbortSignal) {
  const publicKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!publicKey) throw new Error('Missing staging public key');

  const response = await fetch(healthUrl, {
    signal,
    headers: { apikey: publicKey, 'Cache-Control': 'no-cache' },
  });
  if (!response.ok || (await response.json()).name !== 'GoTrue') {
    throw new Error('Staging health check failed');
  }
}
