import { ArtistMusicPreview } from './ArtistMusicPreview';
import { ArtistShows } from './ArtistShows';
import { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FormScrollView } from './FormScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StudioHeader, StudioTabs } from './StudioNavigation';
import { ArrowRight, MessageCircle, UserCheck, UserPlus } from 'lucide-react-native';
import { darkAccentInk, type ArtistPresentation } from '../../../src/lib/studio/artist-presentation';
import { tabNames, type StudioTab } from '../../../src/lib/studio/model';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import { useArtistFonts } from '../lib/artist-fonts';
import { cardRadius, colors, fieldRadius, pillRadius, spacing, typeSizes } from '../lib/theme';
import { ArtistArtwork } from './ArtistArtwork';
import { PublicPageSections, SectionTheme } from './PublicPageSections';
import { s } from './controls';
import type { PublicAction } from '../lib/auth-return';

type Props = {
  page: PublicPageData; artist: ArtistPresentation; base: string; profileName?: string;
  signedIn: boolean; busy: boolean; status: string; error: string;
  back: () => void; choose: () => void; share: () => void; follow: () => void; refresh: () => void;
  chooseFor: (action: PublicAction, date?: string) => void;
  compose: (booking: boolean, date?: string) => void; open: (url: string) => void;
};
const pressed = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.7 : 1 });

export function ArtistPublicPage({ page, artist, base, profileName, signedIn, busy, status, error,
  back, choose, chooseFor, share, follow, refresh, compose, open }: Props) {
  const [selected, setSelected] = useState<StudioTab>('home');
  const tab = page.tabs.includes(selected) ? selected : 'home';
  const { width, height } = useWindowDimensions();
  const fonts = useArtistFonts(artist.fonts);
  const p = artist.palette;
  const edge = p.text + '38';
  const primaryInk = darkAccentInk(p.accent) ? colors['ink-black'] : colors['on-danger'];
  const nameSize = Math.max(56, Math.min(132, width * 0.90 / artist.nameFit));
  const center = artist.layout === 'centered', right = artist.layout === 'right';
  const align = center ? 'center' : right ? 'right' : 'left';
  const uri = new URL(page.cover, base).href;
  const next = page.shows.find(show => show.date >= new Date().toISOString().slice(0, 10));
  const day = next ? new Date(next.date + 'T12:00:00') : null;
  const guest = !profileName;
  const byline = profileName ? 'Acting as ' + profileName : signedIn ? 'Choose a profile' : 'Sign in';
  const actionStyle = (fill = 'transparent') => [styles.action, { backgroundColor: fill, borderColor: p.text }];
  const eyebrow = { fontFamily: fonts.mono, color: p.textMuted, fontSize: typeSizes.eyebrow, letterSpacing: 1.4, textTransform: 'uppercase' as const };
  const identity = <View style={styles.intro}>
    <Text style={[eyebrow, { color: p.accent, textAlign: align }]}>{artist.kicker}</Text>
    <View accessible accessibilityRole="header" accessibilityLabel={page.name}>
      {artist.words.map((word, i) => <Text key={i} adjustsFontSizeToFit numberOfLines={1}
        style={{ color: p.text, fontFamily: fonts.name, textAlign: align, fontSize: nameSize,
          lineHeight: nameSize * 0.84, includeFontPadding: false, textTransform: fonts.uppercase ? 'uppercase' : 'none' }}>{word}</Text>)}
    </View>
    {!!page.tagline && <Text style={{ fontFamily: fonts.body, color: p.text, fontSize: typeSizes['body-lg'], textAlign: align }}>{page.tagline}</Text>}
  </View>;
  return <SafeAreaView style={[styles.page, { backgroundColor: p.background }]}>
    <StatusBar barStyle={artist.light ? 'dark-content' : 'light-content'} />
    <StudioHeader {...{ base, byline, back, choose, share, primaryInk }} light={artist.light} ink={p.text}
      muted={p.textMuted} body={fonts.body} fill={p.accent} />
    <View style={styles.page}>
      <FormScrollView key={tab} contentContainerStyle={styles.grow}>
        <View style={[styles.canvas, center && { justifyContent: 'center' }, tab !== 'home' && styles.secondary]}>
          {(tab === 'home' || tab === 'music') && <View pointerEvents="none" style={[StyleSheet.absoluteFill, artist.layout === 'cover' && tab === 'home' && { bottom: undefined, height: Math.min(height * 0.4, 400) }]}>
            <ArtistArtwork key={uri} {...{ artist, uri }} home={tab === 'home'} />
          </View>}
          {error ? <Pressable accessibilityRole="button" onPress={refresh}><Text accessibilityRole="alert" style={{ color: p.text }}>{error} · Try again</Text></Pressable> : null}
          {tab === 'home' ? <View style={[styles.body, artist.layout === 'top' && { minHeight: height * 0.46, justifyContent: 'space-between' },
            artist.layout === 'cover' && { paddingTop: Math.min(height * 0.4, 400) }]}>
            {identity}
            <View style={styles.intro}>
              {!!artist.chips.length && <View style={[styles.chips, { justifyContent: center ? 'center' : right ? 'flex-end' : 'flex-start' }]}>
                {artist.chips.map((chip, index) => <View key={index} style={[styles.chip, { borderColor: p.text + '59', backgroundColor: p.surface }]}>
                  <Text style={{ color: p.text, fontFamily: fonts.body, fontSize: spacing['space-4'] * 0.8, lineHeight: spacing['space-4'] * 1.2 }}>{chip}</Text>
                </View>)}
              </View>}
              {page.tabs.includes('shows') && <Pressable accessibilityRole="button" onPress={() => setSelected('shows')}
                style={state => [styles.show, { borderColor: edge, backgroundColor: p.surface + 'CA' }, pressed(state)]}>
                <View style={[styles.date, { backgroundColor: next ? p.accent : p.surfaceAlt }]}>
                  {day && <Text style={[eyebrow, { color: primaryInk }]}>{day.toLocaleDateString('en-US', { month: 'short' })}</Text>}
                  <Text style={[s.buttonText, { color: next ? primaryInk : p.text, fontSize: typeSizes.heading }]}>{day?.getDate() ?? 0}</Text>
                </View>
                <View style={styles.showTitle}><Text style={eyebrow}>Next show</Text>
                  <Text style={{ color: p.text, fontFamily: 'Figtree_700Bold', fontSize: typeSizes.body }}>{next?.venue || 'Nothing yet. Be the venue.'}</Text></View>
                <ArrowRight color={p.text} size={20} />
              </Pressable>}
              <View style={styles.chips}>
                {(page.canContact || guest) && <>
                  <Pressable accessibilityRole="button" onPress={() => guest ? chooseFor('booking') : compose(true)}
                    style={state => [actionStyle(p.accent), styles.book, pressed(state)]}>
                    <Text style={[s.buttonText, { color: primaryInk }]}>{artist.solo ? 'Book the artist' : 'Book the band'}</Text>
                    <ArrowRight color={primaryInk} size={18} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Private chat" onPress={() => guest ? chooseFor('chat') : compose(false)}
                    style={state => [actionStyle(), pressed(state)]}>
                    <MessageCircle color={p.text} size={18} /><Text style={[s.buttonText, { color: p.text }]}>Chat</Text>
                  </Pressable>
                </>}
                {(page.following !== undefined || guest) && <Pressable accessibilityRole="button"
                  accessibilityLabel={guest ? 'Sign in to follow ' + page.name : page.following ? 'Unfollow' : 'Follow'}
                  accessibilityState={{ selected: !!page.following, disabled: busy }} disabled={busy} onPress={guest ? () => chooseFor('follow') : follow}
                  style={state => [actionStyle(page.following ? p.surfaceAlt : 'transparent'), pressed(state)]}>
                  {page.following ? <UserCheck size={20} color={p.text} /> : <UserPlus size={20} color={p.text} />}
                </Pressable>}
              </View>
              {!!status && <Text accessibilityLiveRegion="polite" style={{ color: p.text }}>{status}</Text>}
            </View>
          </View> : tab === 'shows' ? <ArtistShows {...{ page, artist, fonts, primaryInk, open }}
            inquire={page.canContact ? date => compose(true, date) : guest ? date => chooseFor('booking', date) : undefined} /> : <SectionTheme palette={p} fonts={fonts}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.heading, color: p.text, fontSize: tab === 'about' ? 84 : typeSizes['display-lg'],
              textTransform: fonts.headingUppercase ? 'uppercase' : 'none' }}>{tabNames[tab]}</Text>
            {tab === 'music' && <ArtistMusicPreview {...{ page, artist, open }} />}
            <PublicPageSections page={page} tab={tab} base={base} open={open} showDates={() => setSelected('shows')}
              inquire={page.canContact ? date => compose(true, date) : guest ? date => chooseFor('booking', date) : undefined} />
          </SectionTheme>}
        </View>
      </FormScrollView>
      <StudioTabs tabs={page.tabs} {...{ tab, primaryInk }} select={setSelected} surface={p.surface} accent={p.accent} ink={p.text} />
    </View>
  </SafeAreaView>;
}

const sp = spacing;
const styles = StyleSheet.create({
  page: { flex: 1 }, grow: { flexGrow: 1 },
  canvas: { flexGrow: 1, paddingHorizontal: sp['space-4'], paddingTop: sp['space-8'], paddingBottom: sp['space-12'] * 2, justifyContent: 'flex-end' },
  secondary: { justifyContent: 'flex-start', gap: sp['space-6'], paddingHorizontal: sp['space-6'], paddingTop: sp['space-12'] },
  body: { gap: sp['space-6'] }, intro: { gap: sp['space-4'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp['space-2'] },
  chip: { borderWidth: 1, borderRadius: pillRadius, paddingHorizontal: sp['space-4'] * 0.7, paddingVertical: sp['space-4'] * 0.2 },
  show: { flexDirection: 'row', alignItems: 'center', gap: sp['space-3'], padding: sp['space-2'], paddingRight: sp['space-4'], borderWidth: 1, borderRadius: cardRadius },
  date: { width: 56, minHeight: 56, borderRadius: fieldRadius, alignItems: 'center', justifyContent: 'center' },
  showTitle: { flex: 1, gap: sp['space-1'] },
  action: { minHeight: sp['space-12'], flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: sp['space-2'],
    paddingHorizontal: sp['space-4'], paddingVertical: sp['space-2'], borderRadius: pillRadius, borderWidth: 1.5 },
  book: { flexGrow: 1 },
});
