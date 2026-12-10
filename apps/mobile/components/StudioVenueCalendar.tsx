import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import { getVenueShowTypeLabel } from '../../../src/lib/venue-booking-date';
import { buildVenueCalendarMonths } from '../../../src/lib/venue-calendar';
import { cardRadius, colors, fieldRadius, pillRadius, spacing as sp, typeSizes } from '../lib/theme';
import { Button, pressableRow, s } from './controls';

const labels = { open: 'Open', partial: 'Partially filled', full: 'Full', unavailable: 'Unavailable' };
const tones = { open: colors.surface, partial: colors['success-tint'], full: colors['surface-2'], unavailable: colors['surface-2'] };

export function StudioVenueCalendar({ days, inquire, headingFont }: { headingFont: string; days: PublicPageData['calendar']; inquire?: (date: string) => void }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(days[0]?.date);
  const first = days[0]?.date;
  const months = useMemo(() => first ? buildVenueCalendarMonths({ todayIso: first, bookingDates: [], bookings: [] }) : [], [first]);
  const entries = useMemo(() => new Map(days.map(d => [d.date, d])), [days]);
  const month = months[index], day = entries.get(selected) ?? days[0];
  if (!month || !day) return <Text style={s.meta}>No dates listed.</Text>;
  function today() { setIndex(0); setSelected(first); }
  return <View style={styles.panel}>
    <Text style={styles.label}>Availability</Text><Text accessibilityRole="header" style={[styles.heading, { fontFamily: headingFont, letterSpacing: -1.2 }]}>Booking calendar</Text>
    <View style={styles.badge}><CalendarDays color={colors.ink} size={16} /><Text style={styles.badgeText}>Next six months</Text></View>
    <View style={styles.inner}>
      <View style={styles.row}><CalendarDays color={colors['text-secondary']} size={16} /><Text style={[styles.heading, { fontFamily: headingFont, textTransform: 'uppercase', color: colors['text-secondary'] }]}>Calendar</Text></View>
      <Text style={[s.meta, { lineHeight: 20 }]}>Open dates can still take bookings, partially filled dates still have room on the bill, and full dates are capped.</Text>
      <Text accessibilityLiveRegion="polite" style={[styles.monthTitle, { fontFamily: headingFont }]}>{month.label}</Text>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={today} style={pressableRow([styles.arrow, { paddingHorizontal: sp['space-3'], borderColor: colors.edge }])}>
          <Text style={s.text}>Today</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={!index} accessibilityState={{ disabled: !index }}
          onPress={() => setIndex(index - 1)} style={pressableRow(styles.arrow)}><ChevronLeft color={index ? colors.ink : colors.muted} size={16} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={index === months.length - 1} accessibilityState={{ disabled: index === months.length - 1 }}
          onPress={() => setIndex(index + 1)} style={pressableRow(styles.arrow)}><ChevronRight color={index === months.length - 1 ? colors.muted : colors.ink} size={16} /></Pressable>
      </View>
      <View style={styles.grid}>
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <View key={d} style={styles.cell}><Text style={styles.weekday}>{d}</Text></View>)}
        {month.cells.map(cell => {
          const entry = cell.inCurrentMonth ? entries.get(cell.date) : undefined;
          const active = day.date === cell.date;
          return <View key={cell.date} style={styles.cell}><Pressable accessibilityRole="button" disabled={!entry}
            accessibilityState={{ disabled: !entry, selected: active }} accessibilityLabel={cell.date + (entry ? ' · ' + labels[entry.status] : '')}
            onPress={() => setSelected(cell.date)} style={pressableRow([styles.date, { backgroundColor: entry ? tones[entry.status] : colors.page,
              borderColor: active ? colors.ink : colors.border }])}>
            <Text style={[styles.number, !entry && { color: colors.muted }]}>{cell.dayOfMonth}</Text>
            {entry && entry.status !== 'unavailable' && entry.billCap != null && <Text style={styles.count}>{entry.confirmedCount}/{entry.billCap}</Text>}
          </Pressable></View>;
        })}
      </View>
    </View>
    <Text style={styles.label}>Selected date</Text>
    <Text style={s.section}>{new Date(day.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
    <Text style={s.text}>{labels[day.status]}{day.status !== 'unavailable' && day.billCap != null ? ' · ' + day.confirmedCount + '/' + day.billCap + ' filled' : ''}</Text>
    {!!day.showType && <Text style={s.meta}>{getVenueShowTypeLabel(day.showType)}</Text>}
    {!!day.genreFocus && <Text style={s.meta}>{day.genreFocus}</Text>}
    {inquire && (day.status === 'open' || day.status === 'partial') && <Button label="Message venue about this date" onPress={() => inquire(day.date)} />}
  </View>;
}
const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: cardRadius + sp['space-2'], borderWidth: 1, borderColor: colors.border, padding: sp['space-6'], gap: sp['space-4'] },
  heading: { color: colors.ink, fontSize: typeSizes['display-lg'], lineHeight: 50 },
  label: { color: colors['text-secondary'], fontFamily: 'Figtree_700Bold', fontSize: typeSizes.caption, textTransform: 'uppercase', letterSpacing: 1.4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: sp['space-2'], minHeight: sp['space-10'], paddingHorizontal: sp['space-3'],
    borderRadius: pillRadius, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.page, marginVertical: sp['space-2'] },
  badgeText: { color: colors['text-secondary'], fontSize: typeSizes.caption, fontFamily: 'Figtree_700Bold' },
  inner: { borderWidth: 1, borderColor: colors.border, padding: sp['space-3'], borderRadius: cardRadius, gap: sp['space-4'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp['space-1'] },
  monthTitle: { marginTop: sp['space-4'], paddingTop: sp['space-8'], borderTopWidth: 1, borderTopColor: colors.border,
    fontSize: typeSizes['display-md'], textTransform: 'uppercase', color: colors.ink },
  arrow: { minWidth: sp['space-10'], minHeight: sp['space-10'], alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: pillRadius },
  grid: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: '14.2857%', padding: 1 },
  date: { minHeight: 56, paddingVertical: sp['space-1'], alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: fieldRadius / 2 },
  weekday: { textAlign: 'center', paddingVertical: sp['space-2'], textTransform: 'uppercase', fontSize: typeSizes['badge-label'], color: colors.muted },
  number: { color: colors.ink, fontFamily: 'Figtree_700Bold', fontSize: typeSizes.caption },
  count: { color: colors.ink, fontFamily: 'Figtree_400Regular', fontSize: typeSizes.eyebrow },
});
