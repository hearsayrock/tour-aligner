import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { Stack, usePathname, useRootNavigationState, useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as ExpoLinking from 'expo-linking';
import { KeyboardAvoidingView, Linking, Platform } from 'react-native';
import { s } from '../components/controls';
import { expoLaunchPath } from '../lib/expo-launch';

import { MobileSessionProvider } from '../lib/session';

export default function RootLayout() {
  const [loaded, error] = useFonts({ BarlowCondensed_800ExtraBold, Figtree_400Regular, Figtree_700Bold });

  return loaded || error ? <MobileSessionProvider><Navigator /></MobileSessionProvider> : null;
}

function Navigator() {
  const router = useRouter();
  const navigation = useRootNavigationState();
  const path = usePathname();
  const handled = useRef(false);
  useEffect(() => {
    if (!navigation?.key || handled.current || Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) return;
    if (path !== '/') { handled.current = true; return; }
    // On iPhone, Expo Go sometimes gives Router an empty initial URL. That
    // skips Router's native link handler, even when RN received the full Camera link.
    let active = true;
    void Linking.getInitialURL().then(raw => {
      if (!active) return;
      handled.current = true;
      const host = new URL(ExpoLinking.createURL('/')).host;
      const target = raw && expoLaunchPath(ExpoLinking.unwrapDevLaunchURL(raw), host);
      if (target) {
        if (__DEV__) console.info('Expo Go restored the native launch destination');
        router.replace(target as Href);
      }
    }).catch(() => { if (active) handled.current = true; });
    return () => { active = false; };
  }, [navigation?.key, path, router]);
  return <KeyboardAvoidingView style={s.page} behavior="padding" enabled={Platform.OS !== 'web'}>
    <Stack screenOptions={{ headerShown: false }} />
  </KeyboardAvoidingView>;
}
