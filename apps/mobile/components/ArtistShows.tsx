import { useMemo, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { buildVenueCalendarMonths } from '../../../src/lib/venue-calendar';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import type { ArtistPresentation } from '../../../src/lib/studio/artist-presentation';
import type { useArtistFonts } from '../lib/artist-fonts';
import { cardRadius, fieldRadius, pillRadius, spacing, typeSizes } from '../lib/theme';
import { s } from './controls';

type Props = {
  page: PublicPageData; artist: ArtistPresentation; fonts: ReturnType<typeof useArtistFonts>;
  primaryInk: string; open: (url: string) => void; inquire?: (date?: string) => void;
};
export function ArtistShows({ page, artist, fonts, primaryInk, open, inquire }: Props) {
  const p = artist.palette;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = page.shows.filter(show => show.date >= today);
  const past = page.shows.filter(show => show.date < today).reverse();
  const months = useMemo(() => buildVenueCalendarMonths({ todayIso: today, bookingDates: [], bookings: [], monthCount: 12 }), [today]);
  const [index, setIndex] = useState(0);
  const month = months[index];
  const body = { color: p.text, fontFamily: fonts.body, fontSize: typeSizes['body-lg'] };
  const title = { color: p.text, fontFamily: fonts.heading, textTransform: fonts.headingUppercase ? 'uppercase' as const : 'none' as const };
  const eyebrow = { fontFamily: fonts.mono, color: p.accent, fontSize: typeSizes.eyebrow, textTransform: 'uppercase' as const };
  const button = (label: string, press: () => void) => <Pressable accessibilityRole="button" onPress={press}
    style={[s.button, { borderColor: p.text, backgroundColor: p.surface }]}><Text style={[s.buttonText, { color: p.text }]}>{label}</Text></Pressable>;
  const cards = (shows: typeof upcoming, archived = false) => shows.map(show => {
    const day = new Date(show.date + 'T12:00:00');
    return <View key={show.id} style={[st.card, { backgroundColor: p.surface }]}>
      <View style={st.row}>
        <View style={[st.day, { backgroundColor: archived ? p.surfaceAlt : p.accent }]}>
          <Text style={[eyebrow, { color: archived ? p.text : primaryInk }]}>{day.toLocaleDateString('en-US', { month: 'short' })}</Text>
          <Text style={[s.title, { color: archived ? p.text : primaryInk }]}>{day.getDate()}</Text>
        </View><View style={st.detail}><Text style={[title, { fontSize: typeSizes.heading }]}>{show.venue || 'Venue TBA'}</Text>
          <Text style={[body, { color: p.textMuted }]}>{[show.city, show.state, day.toLocaleDateString('en-US', { weekday: 'long' })].filter(Boolean).join(' · ')}</Text></View>
      </View>
      {!archived && !!show.url && button('Tickets', () => open(show.url))}
    </View>;
  });
  return <>
    {upcoming.length ? <><Text accessibilityRole="header" style={[title, st.big]}>Shows</Text>{cards(upcoming)}</> : <>
      <View style={st.group}>
        <Text style={eyebrow}>Shows · 0 upcoming</Text>
        <Text accessibilityRole="header" style={[title, st.big]}>Nothing{'\n'}on the{'\n'}<Text style={{ color: p.accent }}>calendar.</Text></Text>
        <Text style={body}>{page.name} {artist.solo ? 'has' : 'have'} no dates on the books. That’s either a mistake or an opportunity, and we know which one we’d pick.</Text>
      </View>
      <Text numberOfLines={1} style={eyebrow}>No shows booked ✱ Not even one ✱ The van is resting ✱ Snacks are packed ✱ Ask nicely ✱</Text>
      <View style={[st.card, { backgroundColor: p.surface }]}>
        <View style={st.row}>
          <Text style={[st.detail, title, { fontSize: typeSizes.heading }]}>{month.label}</Text>
          {([[-1, ChevronLeft], [1, ChevronRight]] as const).map(([step, Icon]) => {
            const disabled = !months[index + step];
            return <Pressable key={step} accessibilityRole="button" accessibilityLabel={step < 0 ? 'Previous month' : 'Next month'}
              disabled={disabled} style={[st.arrow, { backgroundColor: p.surfaceAlt, opacity: disabled ? 0.4 : 1 }]}
              onPress={() => setIndex(index + step)}><Icon color={p.text} size={18} /></Pressable>;
          })}
        </View>
        <View style={st.grid}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <View key={d} style={st.cell}><Text style={eyebrow}>{d}</Text></View>)}
          {month.cells.map(cell => <View key={cell.date} style={st.cell}>{cell.inCurrentMonth &&
            <Pressable accessibilityRole="button" accessibilityLabel={cell.date} disabled={!inquire || cell.date < today}
              onPress={() => inquire?.(cell.date)} style={[st.number, { backgroundColor: cell.isToday ? p.accent : p.surfaceAlt,
                opacity: cell.date < today ? 0.45 : 1 }]}>
              <Text style={[body, { color: cell.isToday ? primaryInk : p.text, fontSize: typeSizes.body }]}>{cell.dayOfMonth}</Text>
            </Pressable>}</View>)}
        </View>
        {inquire && <Text style={[body, { color: p.textMuted }]}>Choose a date to ask about a show.</Text>}
      </View>
    </>}
    {inquire && <View style={[st.card, { backgroundColor: p.surface }]}>
      <Text style={[title, { fontSize: typeSizes.heading }]}>{upcoming.length ? 'Want them in your room?' : page.name + ' + your venue'}</Text>
      {button(upcoming.length ? 'Request a date' : 'Be the venue', () => inquire())}
    </View>}
    {!!past.length && <><Text style={[title, { fontSize: typeSizes.heading }]}>Past shows</Text>{cards(past, true)}</>}
  </>;
}

const st = StyleSheet.create({
  group: { gap: spacing['space-4'] }, big: { fontSize: typeSizes['display-xl'], lineHeight: typeSizes['display-xl'] },
  card: { gap: spacing['space-3'], padding: spacing['space-4'], borderRadius: cardRadius },
  row: { flexDirection: 'row', gap: spacing['space-2'], alignItems: 'center' }, detail: { flex: 1 },
  day: { minWidth: spacing['space-12'], padding: spacing['space-2'], alignItems: 'center', borderRadius: fieldRadius },
  grid: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: '14.2857%', alignItems: 'center', padding: 1 },
  number: { width: '100%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', borderRadius: fieldRadius },
  arrow: { minWidth: spacing['space-10'], minHeight: spacing['space-10'], justifyContent: 'center', alignItems: 'center', borderRadius: pillRadius },
});
