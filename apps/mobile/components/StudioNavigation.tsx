import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ChevronLeft, Share2 } from 'lucide-react-native';
import { tabNames, type StudioTab } from '../../../src/lib/studio/model';
import { pillRadius, spacing as sp, typeSizes } from '../lib/theme';
import { s } from './controls';

const pressed = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.7 : 1 });

export function StudioHeader({ base, byline, light, ink, muted, body, fill, primaryInk, back, choose, share }: {
  base: string; byline: string; light: boolean; ink: string; muted: string; body: string; fill: string; primaryInk: string;
  back: () => void; choose: () => void; share: () => void;
}) {
  return (
    <View style={styles.head}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={state => [styles.inline, pressed(state)]}>
        <ChevronLeft color={ink} size={15} />
        <Image source={{ uri: new URL('/touraligner/brand/touraligner-logo-' + (light ? 'dark' : 'light') + '.svg', base).href }}
          style={styles.logo} contentFit="contain" />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={byline} onPress={choose} style={state => [styles.actor, pressed(state)]}>
        <Text style={{ color: muted, fontFamily: body, fontSize: typeSizes.caption, textAlign: 'center' }} numberOfLines={2}>{byline}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Share link" onPress={share} style={state => [styles.share, { backgroundColor: fill, borderColor: ink }, pressed(state)]}>
        <Text style={[s.buttonText, { color: primaryInk, fontSize: typeSizes['button-sm'] }]}>Share</Text><Share2 size={14} color={primaryInk} />
      </Pressable>
    </View>
  );
}

export function StudioTabs({ tabs, tab, select, surface, accent, ink, primaryInk, compact }: {
  tabs: StudioTab[]; tab: StudioTab; select: (tab: StudioTab) => void;
  surface: string; accent: string; ink: string; primaryInk: string; compact?: boolean;
}) {
  return (
      <View accessibilityRole="tablist" style={[styles.tabs, compact && { padding: sp['space-1'] * 1.25 }, { backgroundColor: surface, borderColor: ink + '48' }]}>
        {tabs.map(name => <Pressable key={name} accessibilityRole="tab" aria-selected={tab === name}
          accessibilityState={{ selected: tab === name }} onPress={() => select(name)}
          style={state => [styles.tab, name === tab && { backgroundColor: accent }, pressed(state)]}>
          <Text style={[s.buttonText, { color: name === tab ? primaryInk : ink, fontSize: typeSizes['button-sm'] }]}>{tabNames[name]}</Text>
        </Pressable>)}
      </View>
  );
}

const styles = StyleSheet.create({
  share: { minHeight: 38, paddingHorizontal: sp['space-3'], gap: sp['space-1'], flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', borderRadius: pillRadius, borderWidth: 1.5 },
  head: { minHeight: sp['space-12'] + sp['space-3'], paddingHorizontal: sp['space-4'], paddingVertical: sp['space-3'],
    flexDirection: 'row', gap: sp['space-2'], alignItems: 'center', justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', minHeight: sp['space-10'] },
  logo: { width: 100, height: 28 }, actor: { flexShrink: 1, justifyContent: 'center', minHeight: sp['space-10'] },
  tabs: { position: 'absolute', left: sp['space-4'], right: sp['space-4'], bottom: sp['space-3'], flexDirection: 'row',
    borderRadius: pillRadius, padding: sp['space-2'], borderWidth: 1 },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: sp['space-12'], borderRadius: pillRadius },
});
