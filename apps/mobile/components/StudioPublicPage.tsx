import { useState, type ReactNode } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FormScrollView } from './FormScrollView';
import { Image } from 'expo-image';
import { tabNames, type StudioTab } from '../../../src/lib/studio/model';
import type { StudioPagePresentation } from '../../../src/lib/studio/presentation';
import { darkAccentInk } from '../../../src/lib/studio/artist-presentation';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import { useArtistFonts } from '../lib/artist-fonts';
import { cardRadius, colors, pillRadius, spacing as sp, typeSizes } from '../lib/theme';
import { ArtistArtwork } from './ArtistArtwork';
import { StudioHeader, StudioTabs } from './StudioNavigation';
import { StudioVenueCalendar } from './StudioVenueCalendar';
import { PublicBlock, SectionTheme } from './PublicPageSections';
import { Button, pressableRow, s } from './controls';

type Props = {
  page: PublicPageData; studio: StudioPagePresentation; base: string; byline: string; error: string;
  back: () => void; choose: () => void; share: () => void; refresh: () => void; open: (url: string) => void;
  inquire?: (date?: string) => void; actions: ReactNode; managesVenue: boolean; venueCalendar?: () => void;
};
export function StudioPublicPage({ page, studio, base, byline, error, actions, managesVenue, venueCalendar, back, choose, share, refresh, open, inquire }: Props) {
  const [selected, select] = useState<StudioTab>('home');
  const tab = page.tabs.includes(selected) ? selected : 'home';
  const { width } = useWindowDimensions();
  const fonts = useArtistFonts(studio.fonts);
  const p = studio.palette;
  const primaryInk = darkAccentInk(p.accent) ? colors['ink-black'] : colors['on-danger'];
  const nameSize = Math.min(104, Math.max(43.2, width * studio.titleFit * 0.0155));
  const textAlign = studio.layout === 'centered' ? 'center' : studio.layout === 'right' ? 'right' : 'left';
  const alignItems = textAlign === 'center' ? 'center' : textAlign === 'right' ? 'flex-end' : 'flex-start';
  const body = { fontFamily: fonts.body, color: p.text, fontSize: sp['space-4'], lineHeight: sp['space-6'] };
  const kicker = { fontFamily: fonts.mono, color: p.text, fontSize: 11.52, lineHeight: 18.4, letterSpacing: 1, textTransform: 'uppercase' as const };
  const heading = { fontFamily: fonts.heading, color: p.text, fontSize: 48, lineHeight: 51 };
  const uri = new URL(page.cover, base).href;
  return <View style={[styles.page, { backgroundColor: p.background }]}>
    <StatusBar barStyle={studio.light ? 'dark-content' : 'light-content'} />
    <StudioHeader {...{ base, byline, back, choose, share }} light={studio.light} ink={p.text} muted={p.textMuted}
      body={fonts.body} fill={colors.brand} primaryInk={colors['on-brand']} />
    <View style={styles.page}>
      <FormScrollView key={tab} contentContainerStyle={styles.scroll}>
        <View style={[styles.canvas, tab === 'home' && styles.home, tab === 'home' && studio.layout === 'top' && { justifyContent: 'flex-start' }]}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, tab === 'home' && studio.layout === 'cover' && { bottom: '30%' }]}>
            <ArtistArtwork key={uri} artist={studio} uri={uri} home={false} />
          </View>
          {!!error && <Pressable accessibilityRole="button" onPress={refresh}><Text accessibilityRole="alert" style={body}>{error} · Try again</Text></Pressable>}
          {tab === 'home' ? <>
            {!!page.avatar && <View style={{ alignItems, marginBottom: sp['space-4'] }}><Image source={{ uri: new URL(page.avatar, base).href }} contentFit="cover"
              style={[styles.avatar, { borderColor: p.text }]} /></View>}
            <Text style={[kicker, { textAlign }]}>{studio.kicker}</Text>
            <Text accessibilityRole="header" accessibilityLabel={page.name} textBreakStrategy="balanced" style={{ fontFamily: fonts.name, color: p.text, fontSize: nameSize,
              lineHeight: nameSize * 0.94, letterSpacing: -0.035 * nameSize, includeFontPadding: false, textAlign, textTransform: fonts.uppercase ? 'uppercase' : 'none' }}>{page.name}</Text>
            {!!studio.tagline && <Text style={[body, { textAlign, marginTop: sp['space-4'], fontSize: typeSizes.heading }]}>{studio.tagline}</Text>}
            {!!studio.place && <Text style={[body, { textAlign }]}>{studio.place}</Text>}
            {!!page.genres.length && <View style={[styles.genres, { justifyContent: alignItems }]}>{page.genres.map(g =>
              <View key={g} style={[styles.chip, { backgroundColor: p.surface, borderColor: p.text + '59' }]}>
                <Text style={[body, { fontSize: 12.8, lineHeight: 19.2 }]}>{g}</Text></View>)}</View>}
            {actions || (page.claimedVenue !== undefined && (venueCalendar || page.tabs.includes('availability')) &&
              <View style={styles.venueAction}><Button label="Venue calendar" onPress={venueCalendar ?? (() => select('availability'))} /></View>)}
          </> : <>
            <Text style={kicker}>{page.name}</Text>
            <Text accessibilityRole="header" style={[heading, styles.sectionTitle]}>{tabNames[tab]}</Text>
            {tab === 'availability' && venueCalendar && <Button label="Open venue calendar" onPress={venueCalendar} />}
            {tab === 'availability' && !venueCalendar && <StudioVenueCalendar days={page.calendar} inquire={inquire} headingFont={fonts.heading} />}
            {tab === 'lineup' && <View style={styles.details}>{page.lineup.length ? page.lineup.map((a, i) =>
              <View key={i} style={[styles.detail, { borderColor: p.text + '40' }]}>{a.slug
                ? <Pressable accessibilityRole="link" onPress={() => open(new URL('/bands/' + encodeURIComponent(a.slug!), base).href)}>
                  <Text style={[body, { textDecorationLine: 'underline' }]}>{a.name}</Text></Pressable>
                : <Text style={body}>{a.name}</Text>}</View>) : <Text style={body}>No artists listed.</Text>}</View>}
            {tab === 'about' && <SectionTheme palette={p} fonts={fonts}>
              {!!page.description && <Text style={[body, styles.description]}>{page.description}</Text>}
              <View style={styles.details}>{page.facts.map(fact => <View key={fact.label} style={[styles.detail, { width: width < 377 ? '100%' : '48%', borderColor: p.text + '40' }]}>
                <Text style={kicker}>{fact.label}</Text><Text style={body}>{fact.value}</Text></View>)}</View>
              {page.links.map(link => <Pressable key={link.label} accessibilityRole="link" style={pressableRow([styles.link, { borderColor: p.text + '40' }])}
                onPress={() => open(link.url)}><Text style={body}>{link.label} ↗</Text></Pressable>)}
              {page.blocks.map(block => <PublicBlock key={block.id} {...{ block, base, open, inquire }} />)}
              {page.claimedVenue !== undefined && <View style={business.card}><Text style={business.label}>{managesVenue ? 'This profile manages the venue' : page.claimedVenue ? 'Claimed venue' : 'Unclaimed venue'}</Text>
                <Text style={s.meta}>{managesVenue ? 'Manage availability in your venue calendar.' : page.claimedVenue ? 'This venue is already managed on TourAligner.' : 'Claim this profile to manage venue details and receive contact requests.'}</Text></View>}
            </SectionTheme>}
          </>}
        </View>
      </FormScrollView>
      <StudioTabs compact tabs={page.tabs} {...{ tab, select, primaryInk }} surface={p.surface} accent={p.accent} ink={p.text} />
    </View>
  </View>;
}
export const business = StyleSheet.create({
  card: { marginTop: sp['space-4'], padding: sp['space-4'] + sp['space-1'], gap: sp['space-4'], borderRadius: cardRadius + sp['space-2'],
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  label: { fontFamily: 'Figtree_700Bold', color: colors.ink, fontSize: typeSizes.caption, textTransform: 'uppercase', letterSpacing: 1.5 },
  inlineLink: { color: colors['brand-tint-text'], fontFamily: 'Figtree_700Bold' },
});
const styles = StyleSheet.create({
  page: { flex: 1 }, scroll: { flexGrow: 1 },
  canvas: { flexGrow: 1, paddingHorizontal: 20, paddingTop: sp['space-6'], paddingBottom: sp['space-12'] * 2 },
  home: { justifyContent: 'flex-end', paddingTop: sp['space-12'] },
  venueAction: { alignSelf: 'flex-start', marginTop: sp['space-4'] },
  avatar: { width: 56, height: 56, borderWidth: 2, borderRadius: pillRadius },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: sp['space-2'], marginTop: sp['space-4'] },
  chip: { paddingHorizontal: sp['space-3'], paddingVertical: sp['space-1'], borderRadius: pillRadius, borderWidth: 1 },
  sectionTitle: { marginBottom: sp['space-4'] }, description: { fontSize: 17.6, lineHeight: 29, marginBottom: sp['space-4'] },
  details: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: sp['space-4'] },
  detail: { width: '48%', paddingVertical: sp['space-4'], borderBottomWidth: 1 },
  link: { minHeight: sp['space-12'], justifyContent: 'center', borderTopWidth: 1 },
});
