import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fieldRadius, pillRadius, spacing, typeSizes } from '../lib/theme';

export function Button({ label, onPress, primary, disabled, busy, badge, accessibilityLabel }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean; busy?: boolean;
  badge?: number; accessibilityLabel?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: !!disabled, busy }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [
      s.button, !!badge && s.withBadge, primary && s.primary, pressed && (primary ? s.primaryPressed : s.buttonPressed), disabled && s.disabled,
    ]}>
    {({ pressed }) => <><Text accessibilityLiveRegion="polite" style={[
      s.buttonText, primary && s.primaryLabel, pressed && !primary && s.pressedLabel,
    ]}>{label}</Text>
      {!!badge && <View style={s.attentionBadge}><Text style={s.attentionCount}>{badge}</Text></View>}
    </>}
  </Pressable>;
}

export function pressableRow(style: StyleProp<ViewStyle>) {
  return ({ pressed }: { pressed: boolean }) => [style, pressed && s.rowPressed];
}

export function RefreshButton({ label, refresh, disabled }: {
  label: string; refresh: () => Promise<boolean>; disabled?: boolean;
}) {
  const [state, setState] = useState<'idle' | 'refreshing' | 'done'>('idle');
  useEffect(() => {
    if (state !== 'done') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  async function run() {
    setState('refreshing');
    setState(await refresh() ? 'done' : 'idle');
  }
  const busy = state === 'refreshing';
  return <Button label={busy ? 'Refreshing…' : state === 'done' ? 'Refreshed' : label}
    disabled={disabled || busy} busy={busy} onPress={() => void run()} />;
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { flexGrow: 1, padding: spacing['space-6'], gap: spacing['space-3'] },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['space-2'] },
  selected: { backgroundColor: colors['surface-2'], borderColor: colors.ink },
  withBadge: { flexDirection: 'row', gap: spacing['space-2'] },
  attentionBadge: { minWidth: spacing['space-6'], borderRadius: pillRadius, backgroundColor: colors.brand,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing['space-2'], paddingVertical: spacing['space-1'] },
  attentionCount: { fontFamily: 'Figtree_700Bold', fontSize: typeSizes.caption, color: colors['on-brand'] },
  group: { gap: spacing['space-3'] },
  showNav: { paddingHorizontal: spacing['space-4'], paddingTop: spacing['space-3'], gap: spacing['space-2'] },
  thread: { padding: spacing['space-4'], gap: spacing['space-2'] },
  wordmark: { height: spacing['space-10'], width: spacing['space-10'] * (250 / 69), marginBottom: spacing['space-4'] },
  title: { color: colors['ink-strong'], fontFamily: 'BarlowCondensed_800ExtraBold', fontSize: typeSizes['display-md'], textTransform: 'uppercase' },
  text: { color: colors.ink, fontFamily: 'Figtree_400Regular', fontSize: typeSizes.body },
  section: { color: colors.ink, fontFamily: 'Figtree_400Regular', fontSize: typeSizes.heading },
  meta: { color: colors['text-secondary'], fontFamily: 'Figtree_400Regular', fontSize: typeSizes.body },
  error: { color: colors['danger-text'], fontFamily: 'Figtree_400Regular', fontSize: typeSizes.body },
  input: { minHeight: spacing['space-12'], padding: spacing['space-3'], borderWidth: 1, borderColor: colors['border-strong'], borderRadius: fieldRadius, color: colors.ink, backgroundColor: colors.surface, fontFamily: 'Figtree_400Regular', fontSize: typeSizes.body },
  button: { minHeight: spacing['space-12'], justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing['space-4'], paddingVertical: spacing['space-2'], borderWidth: 1.5, borderColor: colors.edge, borderRadius: pillRadius, backgroundColor: colors.surface },
  primary: { backgroundColor: colors.brand },
  primaryLabel: { color: colors['on-brand'] },
  primaryPressed: { backgroundColor: colors['brand-dim'] },
  buttonPressed: { backgroundColor: colors.ink },
  pressedLabel: { color: colors.page },
  rowPressed: { backgroundColor: colors['surface-2'], opacity: 0.7 },
  disabled: { opacity: 0.5 },
  buttonText: { color: colors.ink, fontFamily: 'BarlowCondensed_800ExtraBold', fontSize: typeSizes['button-md'], textTransform: 'uppercase' },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingVertical: spacing['space-3'], gap: spacing['space-1'] },
});
