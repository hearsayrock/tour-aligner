import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { FormScrollView } from './FormScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMobileSession } from '../lib/session';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { api, apiOrigin, errorText, type Bootstrap, type Profile } from '../lib/api';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { PasswordForm, SignIn } from './AccountForms';
import { ProfileSetup } from './ProfileSetup';
import { AccountSettings } from './AccountSettings';
import { clearPendingAuth, clearRecovery, recoveryDestination } from '../lib/native-auth';
import { staging } from '../lib/staging';
import { useResource } from '../lib/use-resource';

export type ProfileAccess = { userId: string; profile: Profile; changeProfile: () => void; openAccount: () => void; onDenied: () => void };
type AccessProps = { children?: (props: ProfileAccess) => ReactNode; onPick?: () => void; returnToVenue?: boolean };

export function AccountAccess({ children, onPick, returnToVenue }: AccessProps) {
  const { userId } = useMobileSession();
  return <SafeAreaView style={s.page}>
    <StatusBar barStyle="dark-content" />
    {!staging ? <Text style={s.error}>The staging public key is missing.</Text> :
      userId === undefined ? <Text style={s.meta}>Restoring your session…</Text> :
      userId ? <Account key={userId} userId={userId} onPick={onPick} returnToVenue={returnToVenue}>{children}</Account> : <SignIn />}
  </SafeAreaView>;
}

function Account({ userId, children, onPick, returnToVenue }: AccessProps & { userId: string }) {
  const router = useRouter();
  const load = useCallback(async () => {
    const [account, recovery] = await Promise.all([api<Bootstrap>(userId, 'bootstrap'), recoveryDestination(userId)]);
    return { ...account, recovery };
  }, [userId]);
  const { data, error, refresh } = useResource(load);
  const { profile: selected, select: setSelected } = useMobileSession();
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pickerRequested, setPickerRequested] = useState(false);
  const reset = useCallback(() => {
    setPickerRequested(true);
    setSelected(null);
    setActionError('Your access changed. Choose a profile to continue.');
    void refresh();
  }, [refresh, setSelected]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setActionError('');
    try { await action(); } catch (err) { setActionError(errorText(err)); }
    finally { setBusy(false); }
  }

  async function accept() {
    await api(userId, 'bootstrap', { acceptedVersion: data?.termsVersion });
    await refresh();
  }
  const params = useLocalSearchParams();
  const [screen, setScreen] = useState<'profiles' | 'setup' | 'account'>(params.openAccount === '1' ? 'account' : 'profiles');
  const back = () => setScreen('profiles');
  const resetAccess = useCallback(() => { setScreen('profiles'); reset(); }, [reset]);
  const soleProfile = data?.profiles.length === 1 && !selected && !pickerRequested && !onPick &&
    screen === 'profiles' && !data.termsVersion && !data.recovery ? data.profiles[0] : null;
  useEffect(() => {
    if (soleProfile) setSelected(soleProfile);
  }, [soleProfile, setSelected]);
  if (!data && !error) return <View style={s.content}><Text style={s.meta}>Loading your account…</Text></View>;
  if (data?.recovery) return <FormScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>Reset password</Text>
    <PasswordForm userId={userId} done={() => { void refresh(); router.replace(data.recovery as Href); }} />
  </FormScrollView>;
  if (data && !data.termsVersion && screen === 'account')
    return <AccountSettings userId={userId} back={back} onDenied={resetAccess} />;
  if (data && !data.termsVersion && screen === 'setup')
    return <ProfileSetup userId={userId} back={back} onDenied={resetAccess} created={async profile => {
      if (!await refresh()) throw new Error('Could not refresh profiles. Try again.');
      setSelected(profile); back(); onPick?.();
    }} />;
  const profile = soleProfile ?? data?.profiles.find(p => p.id === selected?.id && p.kind === selected.kind);
  if (onPick && returnToVenue && data && !data.termsVersion) return <View style={s.content}>
    <Button primary label="Continue to venue" onPress={onPick} /></View>;
  if (!onPick && profile && !data?.termsVersion)
    return children?.({ profile, userId, changeProfile: () => {
      setPickerRequested(true); setSelected(null); setActionError(''); void refresh();
    }, openAccount: () => setScreen('account'), onDenied: reset }) ?? null;

  return <ScrollView contentContainerStyle={s.content}>
    <Text style={s.meta}>TourAligner Staging</Text>
    <Text accessibilityRole="header" style={s.title}>{data?.termsVersion ? 'Updated Terms and Conditions' : 'Choose a profile'}</Text>
    {error || actionError ? <Text accessibilityRole="alert" style={s.error}>{error || actionError}</Text> : null}
    {data?.termsVersion ? <>
      <Text style={s.text}>To continue using TourAligner, confirm that you have read and agree to the current Terms and Conditions.</Text>
      <Button label="Read the Terms and Conditions" onPress={() => void run(() => Linking.openURL(apiOrigin() + '/terms'))} />
      <Button primary disabled={busy} label="I agree to the Terms and Conditions" onPress={() => void run(accept)} />
    </> : data?.profiles.map(p => <Pressable style={pressableRow(s.row)} accessibilityRole="button" key={p.kind + p.id}
      onPress={() => { setSelected(p); setActionError(''); onPick?.(); }}>
      <Text style={s.text}>{p.name}</Text><Text style={s.meta}>{p.kind === 'band' ? 'Artist' : 'Venue'}</Text>
    </Pressable>)}
    {data && !data.termsVersion && <>
      <Button primary={!data.profiles.length} label="Set up a profile" onPress={() => setScreen('setup')} />
      <Button label="Account" onPress={() => setScreen('account')} />
    </>}
    {(error || data?.profiles.length === 0) && <RefreshButton label="Refresh" disabled={busy} refresh={refresh} />}
    <Button label="Sign out" disabled={busy} onPress={() => void run(async () => {
      await Promise.all([clearPendingAuth(), clearRecovery()]);
      const { error } = await staging!.auth.signOut({ scope: 'local' });
      if (error) throw error;
    })} />
  </ScrollView>;
}
