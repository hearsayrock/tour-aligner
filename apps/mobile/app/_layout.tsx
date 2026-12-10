import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';

import { MobileSessionProvider } from '../lib/session';

export default function RootLayout() {
  const [loaded, error] = useFonts({ BarlowCondensed_800ExtraBold, Figtree_400Regular, Figtree_700Bold });

  return loaded || error ? <MobileSessionProvider><Stack screenOptions={{ headerShown: false }} /></MobileSessionProvider> : null;
}
