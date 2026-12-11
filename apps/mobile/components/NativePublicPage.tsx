import { SafeAreaView } from 'react-native-safe-area-context';
import { ArtistPublicPage } from './ArtistPublicPage';
import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { FormScrollView, FormTextInput } from './FormScrollView';
import { useRouter } from 'expo-router';
import type { PublicAction } from '../lib/auth-return';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import type { Directory } from '../../../src/lib/mobile-discovery';
import type { StudioTab } from '../../../src/lib/studio/model';
import { api, type Profile } from '../lib/api';
import { publicPageUrl } from '../lib/public-page-url';
import { useResource, useProfileAction } from '../lib/use-resource';
import { useChatSend } from '../lib/use-chat-send';
import { spacing } from '../lib/theme';
import { Button, pressableRow, s } from './controls';
import { ApplicationForm } from './ApplicationForm';
import { SharePageLink, sharePublicUrl } from './PublicPageActions';
import { PublicPageSections, PublicPhoto } from './PublicPageSections';
import { business, StudioPublicPage } from './StudioPublicPage';
import { SchedulePicker } from './SchedulePicker';

const tabNames: Record<StudioTab, string> = {
  home: 'Home', music: 'Music', shows: 'Shows', about: 'About', lineup: 'Lineup', availability: 'Calendar',
};
type Props = {
  directory: Directory; slug: string; userId: string | null; profile: Profile | null;
  resume?: PublicAction; resumeDate?: string; chooseFor?: (action: PublicAction, date?: string) => void;
  back: () => void; choose: () => void; onDenied: () => void; onBackstage: (eventId: string) => void; embedded?: boolean; onVenueCalendar?: () => void;
};
type Compose = { booking: boolean; date?: string };

export function NativePublicPage({ directory, slug, userId, profile, back, choose, chooseFor = choose, resume, resumeDate, onDenied, onBackstage, embedded, onVenueCalendar }: Props) {
  const router = useRouter();
  const query = new URLSearchParams({ directory, slug });
  if (profile) { query.set('kind', profile.kind); query.set('profileId', profile.id); }
  const path = 'public-pages?' + query.toString();
  const load = useCallback(async () => {
    const base = publicPageUrl(directory, slug);
    const item = await api<PublicPageData>(profile ? userId : null, path);
    return { ...item, base };
  }, [userId, profile, path, directory, slug]);
  const { data: page, refresh, error } = useResource(load, onDenied);
  const action = useProfileAction(onDenied);
  const sendOnce = useChatSend();
  const [selected, setSelected] = useState<StudioTab>('home');
  const Frame = embedded ? View : SafeAreaView;
  const [compose, setCompose] = useState<Compose | null>(profile && (resume === 'booking' || resume === 'chat')
    ? { booking: resume === 'booking', date: resumeDate } : null);
  const [confirmFollow, setConfirmFollow] = useState(!!profile && resume === 'follow');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [datePicker, setDatePicker] = useState(false);
  const base = page?.base ?? '';
  const contactPath = 'discovery?kind=' + profile?.kind + '&profileId=' + profile?.id;
  const targetKind = directory === 'artists' ? 'band' : 'venue';
  const tab = page?.tabs.includes(selected) ? selected : 'home';
  function startCompose(booking: boolean, date?: string) {
    setSent(false);
    setCompose({ booking, date });
    setMessage('');
    setDatePicker(false);
  }
  function open(url: string) {
    void action.run(async () => {
      const link = new URL(url);
      if (!['https:', 'http:'].includes(link.protocol)) return;
      const match = /^\/(bands|venues|events)\/([^/]+)\/?$/.exec(link.pathname);
      if (link.origin === new URL(base).origin && match)
        router.push({ pathname: '/[directory]/[slug]', params: { directory: match[1], slug: decodeURIComponent(match[2]) } });
      else await Linking.openURL(link.href);
    });
  }
  function follow() {
    if (!page || !userId || !profile || page.following === undefined) return;
    void action.run(async () => {
      await api(userId, contactPath, { operation: 'follow', targetKind, targetId: page.id, following: !page.following });
      await refresh();
    });
  }
  function send() {
    if (!page || !userId || !profile || !compose || !message.trim()) return;
    const subject = 'Booking inquiry' + (compose.date ? ' for ' + compose.date : '');
    void action.run(async () => {
      const body = compose.booking ? subject + '\n\n' + message.trim() : message.trim();
      await sendOnce(body, requestId => api(userId, contactPath, {
        operation: 'contact', targetKind, targetId: page.id, message: body, requestId,
      }));
      setCompose(null);
      setSent(true);
      await refresh();
    });
  }
  if (page && compose && userId && profile && page.canContact) return <Frame style={s.page}><FormScrollView contentContainerStyle={s.content}>
    <Button label="Back" disabled={action.busy} onPress={() => setCompose(null)} />
    <Text style={s.meta}>Acting as {profile.name}</Text>
    <Text accessibilityRole="header" style={s.title}>{compose.booking ? 'Booking inquiry' : 'Private chat'}</Text>
    <Text style={s.text}>To {page.name}</Text>
    {compose.booking && <Button label={compose.date || 'Add a date'} onPress={() => setDatePicker(true)} />}
    {datePicker && <SchedulePicker mode="date" label="Booking date" value={compose.date ? new Date(compose.date + 'T12:00:00') : new Date()}
      onChange={date => setCompose({ ...compose, date })} close={() => setDatePicker(false)} />}
    <Text style={s.text}>Message</Text>
    <FormTextInput style={s.input} accessibilityLabel="Message" multiline editable={!action.busy} value={message} onChangeText={setMessage} />
    {action.error ? <Text accessibilityRole="alert" style={s.error}>{action.error}</Text> : null}
    <Button primary label="Send message" disabled={action.busy || !message.trim()} onPress={send} />
  </FormScrollView></Frame>;
  if (page?.artist && confirmFollow && page.following === false) return <Frame style={s.page}><View style={s.content}>
    <Text style={s.meta}>Acting as {profile?.name}</Text><Button label={'Follow ' + page.name} onPress={() => { setConfirmFollow(false); follow(); }} />
    <Button label="Back" onPress={() => setConfirmFollow(false)} /></View></Frame>;
  if (page?.artist) return <ArtistPublicPage key={Object.values(page.artist.fonts).join('/')} page={page} artist={page.artist}
    {...{ base, back, choose, chooseFor, open, follow }} profileName={profile?.name} signedIn={!!userId} busy={action.busy}
    compose={startCompose} status={sent ? 'Message sent.' : ''} error={error || action.error}
    share={() => void action.run(() => sharePublicUrl(base))} refresh={() => void refresh()} />;
  if (page?.studio) {
    const byline = profile ? 'Acting as ' + profile.name : userId ? 'Choose a profile' : 'Sign in';
    const venue = directory === 'venues';
    const guestAction = (message: string) => <Text style={[s.meta, { lineHeight: spacing['space-6'] }]}><Text accessibilityRole="link" onPress={() => chooseFor(venue ? 'chat' : 'apply')}
      style={business.inlineLink}>{userId ? 'Choose a profile' : 'Sign in'}</Text>{message}</Text>;
    const managesVenue = venue && profile?.kind === 'venue' && profile.id === page.id;
    const actions = venue ? page.claimedVenue === false ? <VenueClaim userId={userId} id={page.id} choose={() => chooseFor('claim')} onDenied={() => chooseFor('claim')} />
      : (page.canContact || (!profile && page.claimedVenue)) && <View style={business.card}>
      <Text style={business.label}>Private chat</Text>
      {page.canContact ? <Button label="Start private chat" onPress={() => startCompose(false)} />
        : guestAction(userId ? ' to start a private chat.' : ' and choose a profile to start a private chat.')}
      {sent && <Text style={s.meta} accessibilityLiveRegion="polite">Message sent.</Text>}
    </View> : <>
      {profile && <View style={business.card}>
        <View accessibilityRole="tablist" style={s.choices}>
          <View accessibilityRole="tab" aria-selected accessibilityState={{ selected: true }} style={[s.button, s.selected]}><Text style={s.buttonText}>Event</Text></View>
          {page.backstage && <Pressable accessibilityRole="tab" aria-selected={false} accessibilityState={{ selected: false }}
            onPress={() => onBackstage(page.id)} style={pressableRow(s.button)}><Text style={s.buttonText}>Backstage</Text></Pressable>}
        </View>
        {!!page.membership && <Text style={s.text}>{profile.name} · {page.membership}</Text>}
        {page.canApply && userId && <ApplicationForm {...{ userId, profile, refresh, onDenied }} initiallyOpen={resume === 'apply'} eventId={page.id} />}
      </View>}
      {!profile && page.acceptingApplications && <View style={[business.card, styles.application]}><Text style={s.text}>Apply</Text>
        {guestAction(userId ? ' to apply as an artist.' : ' with an artist profile to apply.')}</View>}
      {page.cancelled && <View style={business.card}><Text style={s.text}>Event cancelled</Text></View>}
    </>;
    return <Frame style={[s.page, { backgroundColor: page.studio.palette.background }]}>
      <StudioPublicPage key={Object.values(page.studio.fonts).join('/')} studio={page.studio}
        {...{ page, base, byline, actions, back, choose, open }} error={error || action.error} refresh={() => void refresh()}
        share={() => void action.run(() => sharePublicUrl(base))} managesVenue={managesVenue} venueCalendar={managesVenue ? onVenueCalendar : undefined}
        inquire={venue && page.canContact && profile?.kind === 'band' ? date => startCompose(true, date) : undefined} />
    </Frame>;
  }
  return <Frame style={s.page}>
    <View style={styles.nav}>
      <Button label="Back" onPress={back} />
      <Pressable accessibilityRole="button" style={pressableRow(styles.identity)} onPress={choose}>
        <Text style={s.text}>{profile ? 'Acting as ' + profile.name : userId ? 'Choose a profile' : 'Sign in'}</Text>
      </Pressable>
    </View>
    <FormScrollView>
      {error ? <View style={s.thread}><Text accessibilityRole="alert" style={s.error}>{error}</Text>
        <Button label="Try again" onPress={() => void refresh()} /></View> : null}
      {!page && !error && <Text style={[s.meta, s.thread]}>Loading page…</Text>}
      {page && <>
        <View style={{ backgroundColor: page.background }}>
          <PublicPhoto base={base} source={page.cover} />
          <View style={[styles.nameplate, { borderTopColor: page.accent }]}>
            {!!page.avatar && <PublicPhoto portrait base={base} source={page.avatar} />}
            <Text style={[s.meta, { color: page.ink }]}>{page.subtitle}</Text>
            <Text style={[s.title, { color: page.ink }]} accessibilityRole="header">{page.name}</Text>
            {!!page.tagline && <Text style={[s.text, { color: page.ink }]}>{page.tagline}</Text>}
            {!!page.genres.length && <Text style={[s.meta, { color: page.ink }]}>{page.genres.join(' · ')}</Text>}
          </View>
        </View>
        <View style={s.content}>
          <View style={s.choices}>
            {typeof page.following === 'boolean' && <Button primary label={page.following ? 'Unfollow' : 'Follow'} disabled={action.busy} onPress={follow} />}
            {page.canContact && <Button label="Private chat" onPress={() => startCompose(false)} />}
            {page.canContact && directory === 'artists' && <Button label="Booking inquiry" onPress={() => startCompose(true)} />}
            {page.backstage && <Button label="Backstage" onPress={() => onBackstage(page.id)} />}
            <SharePageLink {...{ directory, slug, onDenied }} />
          </View>
          {sent && <Text accessibilityLiveRegion="polite" style={s.text}>Message sent.</Text>}
          {action.error ? <Text accessibilityRole="alert" style={s.error}>{action.error}</Text> : null}
          {!!page.membership && <Text style={s.text}>{profile?.name} · {page.membership}</Text>}
          {page.canApply && userId && profile && <ApplicationForm {...{ userId, profile, refresh, onDenied }} eventId={page.id} />}
          {page.tabs.length > 1 && <View accessibilityRole="tablist" style={s.choices}>{page.tabs.map(name =>
            <Pressable key={name} accessibilityRole="tab" aria-selected={tab === name} accessibilityState={{ selected: tab === name }}
              style={pressableRow([s.button, tab === name && s.selected])} onPress={() => setSelected(name)}>
              <Text style={s.buttonText}>{tabNames[name]}</Text>
            </Pressable>)}</View>}
          <PublicPageSections {...{ page, tab, base, open }} showDates={() => setSelected('shows')} inquire={page.canContact && (directory === 'artists' || profile?.kind === 'band')
            ? date => startCompose(true, date) : undefined} openArtist={artist => router.push({
              pathname: '/[directory]/[slug]', params: { directory: 'bands', slug: artist },
            })} />
        </View>
      </>}
    </FormScrollView>
  </Frame>;
}

function VenueClaim({ userId, id, choose, onDenied }: { userId: string | null; id: string; choose: () => void; onDenied: () => void }) {
  const load = useCallback(async () => userId ? api<{ pending: boolean }>(userId, 'setup?venueId=' + id) : { pending: false }, [userId, id]);
  const { data, error, refresh } = useResource(load);
  const action = useProfileAction(onDenied);
  const [submitted, setSubmitted] = useState(false);
  return <View style={business.card}>
    {submitted || data?.pending ? <Text style={s.text}>Your venue claim is pending review.</Text> :
      <Button label={userId ? 'Claim this venue' : 'Sign in to claim this venue'} disabled={action.busy} onPress={() => {
        if (!userId) { choose(); return; }
        void action.run(async () => { await api(userId, 'setup', { operation: 'claim', id }); setSubmitted(true); await refresh(); });
      }} />}
    {error || action.error ? <Text accessibilityRole="alert" style={s.error}>{action.error || error}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing['space-3'], padding: spacing['space-3'] },
  application: { alignSelf: 'flex-start', marginHorizontal: spacing['space-6'], marginTop: spacing['space-10'] },
  identity: { flexShrink: 1, minHeight: spacing['space-12'], justifyContent: 'center', paddingHorizontal: spacing['space-2'] },
  nameplate: { gap: spacing['space-1'], padding: spacing['space-6'], borderTopWidth: spacing['space-1'] },
});
