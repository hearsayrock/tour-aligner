import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fieldRadius, pillRadius, spacing, typeSizes } from '../lib/theme';

export function Button({ label, onPress, primary, disabled }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
    disabled={disabled} onPress={onPress} style={[s.button, primary && s.primary, disabled && s.disabled]}>
    <Text style={[s.buttonText, primary && s.primaryLabel]}>{label}</Text>
  </Pressable>;
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { flexGrow: 1, padding: spacing['space-6'], gap: spacing['space-3'] },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['space-2'] },
  selected: { backgroundColor: colors['surface-2'], borderColor: colors.ink },
  group: { gap: spacing['space-3'] },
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
  disabled: { opacity: 0.5 },
  buttonText: { color: colors.ink, fontFamily: 'BarlowCondensed_800ExtraBold', fontSize: typeSizes['button-md'], textTransform: 'uppercase' },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingVertical: spacing['space-3'], gap: spacing['space-1'] },
});
