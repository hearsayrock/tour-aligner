import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import { digest, getRandomValues, type CryptoDigestAlgorithm } from 'expo-crypto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

// Supabase uses WebCrypto to generate and hash the PKCE verifier. Hermes
// versions without WebCrypto can use the same native primitives through Expo.
if (Platform.OS !== 'web') {
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {} });
  if (!globalThis.crypto.getRandomValues) Object.assign(globalThis.crypto, { getRandomValues });
  if (!globalThis.crypto.subtle) Object.defineProperty(globalThis.crypto, 'subtle', { value: {
    digest: (algorithm: CryptoDigestAlgorithm, data: Parameters<typeof digest>[1]) => digest(algorithm, data),
  } });
}

export const storage = {
  getItem: SecureStore.getItemAsync,
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }),
  removeItem: SecureStore.deleteItemAsync,
};

const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const stagingProjectHost = 'zdfmylywoewtncrnqvod.supabase.co';
const url = process.env.EXPO_PUBLIC_BRANDED_STAGING_AUTH === 'true'
  ? 'https://auth-staging.touraligner.com'
  : 'https://' + stagingProjectHost;
export async function authSettings(): Promise<{ external: Record<string, boolean>; disable_signup: boolean }> {
  const response = await fetch(url + '/auth/v1/settings', { headers: { apikey: key! } });
  if (!response.ok) throw new Error('Could not load sign-in options.');
  return response.json();
}
function makeClient(publicKey: string) {
  return createClient(url, publicKey, {
    auth: {
      storage, userStorage: storage, persistSession: true, storageKey: 'sb-zdfmylywoewtncrnqvod-auth-token',
      autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce',
    },
  });
}

// Metro can reevaluate this module while an earlier client's refresh timer is
// still alive. Both clients would otherwise rotate the same Keychain session.
const runtime = globalThis as typeof globalThis & { tourAlignerStaging?: ReturnType<typeof makeClient> };
export const staging = key ? (__DEV__ ? runtime.tourAlignerStaging ??= makeClient(key) : makeClient(key)) : null;
