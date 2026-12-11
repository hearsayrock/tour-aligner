import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { EventCalendar } from '../../components/EventCalendar';
import { Show } from '../../components/Show';
import { AccountAccess } from '../../components/AccountAccess';
import { NativePublicPage } from '../../components/NativePublicPage';
import { Button, s } from '../../components/controls';
import { useMobileSession } from '../../lib/session';
import { resumeAction, resumeDate, type PublicAction } from '../../lib/auth-return';

function Destination(props: Omit<ComponentProps<typeof NativePublicPage>, 'onBackstage'>) {
  const [room, setRoom] = useState<string | null>(null);
  const [calendar, setCalendar] = useState(false);
  if (calendar && props.userId && props.profile?.kind === 'venue') return <SafeAreaView style={s.page}><EventCalendar
    userId={props.userId} profile={props.profile} back={() => setCalendar(false)} onDenied={props.onDenied} /></SafeAreaView>;
  if (room && props.userId && props.profile) return <SafeAreaView style={s.page}>
    <Show userId={props.userId} profile={props.profile} onDenied={props.onDenied} eventId={room}
      initialTab="Backstage" back={() => setRoom(null)} choose={props.choose} />
  </SafeAreaView>;
  return <NativePublicPage {...props} onBackstage={setRoom} onVenueCalendar={() => setCalendar(true)} />;
}

export default function PublicPage() {
  const params = useLocalSearchParams<{ directory: string; slug: string; selectProfile?: string; returnAction?: string; date?: string }>();
  const router = useRouter();
  const { profile, userId, select } = useMobileSession();
  const [choosing, setChoosing] = useState(params.selectProfile === '1');
  const [resume, setResume] = useState<{ action?: PublicAction; date?: string }>({});
  function chooseFor(action?: PublicAction, date?: string) {
    router.setParams({ returnAction: action ?? '', date: date ?? '' });
    setChoosing(true);
  }
  function picked() {
    setResume({ action: resumeAction(params.returnAction), date: resumeDate(params.date) });
    router.setParams({ selectProfile: '', returnAction: '', date: '' });
    setChoosing(false);
  }
  const onDenied = useCallback(() => { select(null); setChoosing(true); }, [select]);
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  const directory = params.directory === 'bands' ? 'artists' : params.directory;
  const { slug } = params;
  if ((directory !== 'artists' && directory !== 'venues' && directory !== 'events') ||
      typeof slug !== 'string' || !slug || slug === '.' || slug === '..') return <SafeAreaView style={s.page}>
    <View style={s.content}><Button label="Back" onPress={back} />
      <Text accessibilityRole="alert" style={s.error}>This page is unavailable.</Text></View>
  </SafeAreaView>;
  if (!choosing && userId !== undefined) return <Destination key={[directory, slug, userId, profile?.kind, profile?.id].join('/')}
    {...{ directory, userId, profile, slug, back, onDenied, chooseFor }} resume={resume.action} resumeDate={resume.date} choose={() => chooseFor()} />;
  return <SafeAreaView style={s.page}>
    {choosing ? <><View style={s.showNav}><Button label="Back" onPress={() => setChoosing(false)} /></View>
      <AccountAccess onPick={picked} returnToVenue={directory === 'venues' && params.returnAction === 'claim'} /></> : <Text style={s.meta}>Restoring your session…</Text>}
  </SafeAreaView>;
}
