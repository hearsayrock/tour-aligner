import { useFonts } from 'expo-font';
import { getFont } from '../../../src/lib/studio/fonts';
import type { ArtistPresentation } from '../../../src/lib/studio/artist-presentation';

// Load the three faces selected in Studio. Metro resolves the font assets at build time.
const files: Record<string, { title: number; body?: number }> = {
  'figtree': { title: require('@expo-google-fonts/figtree/800ExtraBold/Figtree_800ExtraBold.ttf'), body: require('@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf') },
  'dm-sans': { title: require('@expo-google-fonts/dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf'), body: require('@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf') },
  'inter': { title: require('@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf'), body: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf') },
  'space-grotesk': { title: require('@expo-google-fonts/space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf'), body: require('@expo-google-fonts/space-grotesk/400Regular/SpaceGrotesk_400Regular.ttf') },
  'space-mono': { title: require('@expo-google-fonts/space-mono/700Bold/SpaceMono_700Bold.ttf'), body: require('@expo-google-fonts/space-mono/400Regular/SpaceMono_400Regular.ttf') },
  'barlow-condensed': { title: require('@expo-google-fonts/barlow-condensed/800ExtraBold/BarlowCondensed_800ExtraBold.ttf') },
  'bebas-neue': { title: require('@expo-google-fonts/bebas-neue/400Regular/BebasNeue_400Regular.ttf') },
  'anton': { title: require('@expo-google-fonts/anton/400Regular/Anton_400Regular.ttf') },
  'oswald': { title: require('@expo-google-fonts/oswald/700Bold/Oswald_700Bold.ttf') },
  'big-shoulders': { title: require('@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_800ExtraBold.ttf') },
  'archivo-black': { title: require('@expo-google-fonts/archivo-black/400Regular/ArchivoBlack_400Regular.ttf') },
  'staatliches': { title: require('@expo-google-fonts/staatliches/400Regular/Staatliches_400Regular.ttf') },
  'playfair': { title: require('@expo-google-fonts/playfair-display/800ExtraBold/PlayfairDisplay_800ExtraBold.ttf'), body: require('@expo-google-fonts/playfair-display/400Regular/PlayfairDisplay_400Regular.ttf') },
  'dm-serif': { title: require('@expo-google-fonts/dm-serif-display/400Regular/DMSerifDisplay_400Regular.ttf') },
  'abril': { title: require('@expo-google-fonts/abril-fatface/400Regular/AbrilFatface_400Regular.ttf') },
  'alfa-slab': { title: require('@expo-google-fonts/alfa-slab-one/400Regular/AlfaSlabOne_400Regular.ttf') },
  'bungee': { title: require('@expo-google-fonts/bungee/400Regular/Bungee_400Regular.ttf') },
  'permanent-marker': { title: require('@expo-google-fonts/permanent-marker/400Regular/PermanentMarker_400Regular.ttf') },
  'special-elite': { title: require('@expo-google-fonts/special-elite/400Regular/SpecialElite_400Regular.ttf') },
  'rock-salt': { title: require('@expo-google-fonts/rock-salt/400Regular/RockSalt_400Regular.ttf') },
  'black-ops': { title: require('@expo-google-fonts/black-ops-one/400Regular/BlackOpsOne_400Regular.ttf') },
  'metal-mania': { title: require('@expo-google-fonts/metal-mania/400Regular/MetalMania_400Regular.ttf') },
  'pirata-one': { title: require('@expo-google-fonts/pirata-one/400Regular/PirataOne_400Regular.ttf') },
  'rubik-distressed': { title: require('@expo-google-fonts/rubik-distressed/400Regular/RubikDistressed_400Regular.ttf') },
  'rubik-dirt': { title: require('@expo-google-fonts/rubik-dirt/400Regular/RubikDirt_400Regular.ttf') },
};

export function useArtistFonts(selected: ArtistPresentation['fonts']) {
  const name = getFont(selected.name, 'barlow-condensed');
  const heading = getFont(selected.heading, 'barlow-condensed');
  const body = getFont(selected.body, 'figtree');
  const titleFace = (id: string) => 'studio-title-' + id;
  const bodyFace = 'studio-body-' + body.id;
  const [loaded] = useFonts({
    [titleFace(name.id)]: files[name.id].title,
    [titleFace(heading.id)]: files[heading.id].title,
    [bodyFace]: files[body.id].body ?? files[body.id].title,
    StudioMono: require('@expo-google-fonts/jetbrains-mono/600SemiBold/JetBrainsMono_600SemiBold.ttf'),
  });
  return {
    name: loaded ? titleFace(name.id) : 'BarlowCondensed_800ExtraBold',
    heading: loaded ? titleFace(heading.id) : 'BarlowCondensed_800ExtraBold',
    body: loaded ? bodyFace : 'Figtree_400Regular',
    mono: loaded ? 'StudioMono' : 'Courier',
    uppercase: name.uppercase,
    headingUppercase: heading.uppercase,
  };
}
