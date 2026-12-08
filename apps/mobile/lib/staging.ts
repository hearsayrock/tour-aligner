import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const storage = {
  getItem: SecureStore.getItemAsync,
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }),
  removeItem: SecureStore.deleteItemAsync,
};

const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const staging = key ? createClient('https://zdfmylywoewtncrnqvod.supabase.co', key, {
  auth: {
    storage, userStorage: storage, persistSession: true,
    autoRefreshToken: true, detectSessionInUrl: false,
  },
}) : null;
