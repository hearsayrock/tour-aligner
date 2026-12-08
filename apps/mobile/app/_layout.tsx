import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';

export default function RootLayout() {
  const [loaded, error] = useFonts({ BarlowCondensed_800ExtraBold, Figtree_400Regular });

  return loaded || error ? <Slot /> : null;
}
