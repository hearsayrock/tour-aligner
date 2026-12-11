import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { FormScrollView } from './FormScrollView';
import { api, type Profile } from '../lib/api';
import { colors, fieldRadius, spacing, typeSizes } from '../lib/theme';
import { useResource } from '../lib/use-resource';
import { Show } from './Show';
import { CalendarAvailability, type CalendarBlock } from './CalendarAvailability';
import { Button, RefreshButton, s } from './controls';

type CalendarMonth = { first: string; label: string; days: string[] };
type CalendarEntry = { id: string; eventId: string; title: string; date: string; subtitle?: string; statusLabel?: string; meta?: string };
type Calendar = {
  todayIso: string; months: CalendarMonth[]; events: CalendarEntry[]; blocks?: CalendarBlock[]; bookedDates?: string[];
};
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fullDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const dateLabel = (date: string) => fullDate.format(new Date(date + 'T12:00:00'));

export function EventCalendar({ userId, profile, back, onDenied }: {
  userId: string; profile: Profile; back: () => void; onDenied: () => void;
}) {
  const path = `calendar?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
  const load = useCallback(() => api<Calendar>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  const [show, setShow] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ month: string; date: string } | null>(null);
  const selectedMonth = data?.months.find(month => month.first === selection?.month);
  const activeMonth = selectedMonth ?? data?.months[0];
  const date = selectedMonth && selection ? selection.date : data?.todayIso;
  const entries = data?.events.filter(entry => entry.date === date) ?? [];
  const booked = date && data?.bookedDates?.includes(date);
  const block = data?.blocks?.find(item => item.unavailable_date === date);
  const host = profile.kind === 'venue';
  const { width } = useWindowDimensions();
  if (show) return <Show key={show} eventId={show} {...{ userId, profile, onDenied }} back={() => setShow(null)} />;
  return <FormScrollView contentContainerStyle={[s.content, width < 360 && styles.compact]}>
    <Button label="Back to Dashboard" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Event calendar</Text>
    <Text style={s.meta}>{profile.name}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading calendar…</Text>}
    {data && activeMonth && date && <>
      <MonthGrid calendar={data} month={activeMonth} date={date} host={host}
        select={(month, day) => setSelection({ month: month.first, date: day })} />
      <Text accessibilityRole="header" style={s.section}>{dateLabel(date)}</Text>
      {entries.map(entry => <View key={entry.id} style={s.row}>
        <Text style={s.text}>{entry.title}</Text>
        {entry.statusLabel && <Text style={s.text}>{entry.statusLabel}</Text>}
        {entry.subtitle && <Text style={s.meta}>{entry.subtitle}</Text>}
        {entry.meta && <Text style={s.meta}>{entry.meta}</Text>}
        <Button label="View event" onPress={() => setShow(entry.eventId)} />
      </View>)}
      {host && (block || (!entries.length && !booked)
        ? <CalendarAvailability key={date} {...{ userId, path, date, block, refresh, onDenied }} />
        : <Text style={s.meta}>{entries.length ? 'This date has a show and cannot be blocked.' : 'This date has a booking and cannot be blocked.'}</Text>)}
      {!host && !entries.length && <Text style={s.meta}>No events on this date.</Text>}
    </>}
    <RefreshButton label="Refresh calendar" refresh={refresh} />
  </FormScrollView>;
}

function MonthGrid({ calendar, month, date, host, select }: {
  calendar: Calendar; month: CalendarMonth; date: string; host: boolean;
  select: (month: CalendarMonth, date: string) => void;
}) {
  const index = calendar.months.indexOf(month);
  const eventDays = new Set([...calendar.events.map(event => event.date), ...(calendar.bookedDates ?? [])]);
  const unavailable = new Set(calendar.blocks?.map(block => block.unavailable_date));
  function monthButton(offset: number) {
    const target = calendar.months[index + offset];
    return <Pressable accessibilityRole="button" accessibilityLabel={offset < 0 ? 'Previous month' : 'Next month'}
      disabled={!target} accessibilityState={{ disabled: !target }}
      onPress={() => select(target, target.first.slice(0, 7) === calendar.todayIso.slice(0, 7) ? calendar.todayIso : target.first)}
      style={({ pressed }) => [styles.step, !target && s.disabled, pressed && s.rowPressed]}>
      <Text style={s.section}>{offset < 0 ? '‹' : '›'}</Text>
    </Pressable>;
  }
  return <View style={styles.grid}>
    <View style={styles.monthHeader}>
      {monthButton(-1)}
      <Text accessibilityRole="header" style={s.section}>{month.label}</Text>
      {monthButton(1)}
    </View>
    <View style={styles.week}>{weekdays.map(day => <Text key={day} style={[s.meta, styles.weekday]}>{day}</Text>)}</View>
    {month.days.filter((_, i) => i % 7 === 0).map((start, week) =>
      <View key={start} style={styles.week}>{month.days.slice(week * 7, week * 7 + 7).map(day => {
        const selected = date === day;
        const today = day === calendar.todayIso;
        const blocked = unavailable.has(day);
        const hasShow = eventDays.has(day);
        const label = [dateLabel(day), today && 'Today', blocked && 'Unavailable', hasShow && 'Show'].filter(Boolean).join(', ');
        return <Pressable key={day} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
          style={({ pressed }) => [styles.day, today && styles.today, selected && styles.active, pressed && styles.pressedDay]}
          onPress={() => select(month, day)}>
          <Text style={[s.text, day.slice(0, 7) !== month.first.slice(0, 7) && styles.adjacent, selected && styles.activeText]}>
            {Number(day.slice(-2))}
          </Text>
          <View style={styles.markerSlot}>
            {blocked || hasShow ? <View style={[styles.dot, blocked && styles.bar, selected && styles.activeMarker]} /> : null}
          </View>
        </Pressable>;
      })}</View>)}
    <Text style={[s.meta, styles.legend]}>{host ? '● Show or booking    ▬ Unavailable' : '● Event'}</Text>
  </View>;
}

const styles = StyleSheet.create({
  compact: { paddingHorizontal: spacing['space-1'] },
  grid: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: fieldRadius, paddingBottom: spacing['space-2'] },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing['space-1'] },
  step: { minWidth: spacing['space-12'], minHeight: spacing['space-12'], justifyContent: 'center', alignItems: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: typeSizes.caption, paddingVertical: spacing['space-2'] },
  day: { flex: 1, minHeight: spacing['space-12'], alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: fieldRadius },
  today: { borderColor: colors['border-strong'] },
  active: { backgroundColor: colors.ink, borderColor: colors.ink },
  pressedDay: { opacity: 0.7 },
  activeText: { color: colors.surface },
  adjacent: { color: colors['text-subtle'] },
  markerSlot: { height: spacing['space-2'], justifyContent: 'flex-end' },
  dot: { height: spacing['space-1'], width: spacing['space-1'], borderRadius: fieldRadius, backgroundColor: colors.ink },
  bar: { width: spacing['space-3'] },
  activeMarker: { backgroundColor: colors.surface },
  legend: { paddingHorizontal: spacing['space-3'], paddingTop: spacing['space-2'], fontSize: typeSizes.caption },
});
