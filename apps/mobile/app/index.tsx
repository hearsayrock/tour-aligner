import { useCallback, useEffect, useState } from 'react';
import { AppState, Image, KeyboardAvoidingView, Linking, Pressable, ScrollView, StatusBar, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Backstage } from '../components/Backstage';
import { Button, RefreshButton, pressableRow, s } from '../components/controls';
import { api, apiOrigin, errorText, type Bootstrap, type Profile } from '../lib/api';
import { staging } from '../lib/staging';
import { useResource } from '../lib/use-resource';

export default function MobileApp() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!staging) return;
    const auth = staging.auth;
    const { data } = auth.onAuthStateChange((event, session) => {
      if (__DEV__ && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT'))
        console.info('Staging auth', event);
      setUserId(session?.user.id ?? null);
    });
    const update = (state: string) => {
      if (state === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    };
    update(AppState.currentState ?? 'inactive');
    const subscription = AppState.addEventListener('change', update);
    return () => { subscription.remove(); data.subscription.unsubscribe(); void auth.stopAutoRefresh(); };
  }, []);
  return <SafeAreaView style={s.page}>
    <StatusBar barStyle="dark-content" />
    <KeyboardAvoidingView style={s.page} behavior="padding">
      {!staging ? <Text style={s.error}>The staging public key is missing.</Text> :
        userId === undefined ? <Text style={s.meta}>Restoring your session…</Text> :
        userId ? <Account key={userId} userId={userId} /> : <SignIn />}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function signIn() {
    setPending(true);
    setError('');
    try {
      apiOrigin();
      const { error } = await staging!.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    } catch (err) { setError(errorText(err)); }
    finally { setPending(false); }
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Image accessibilityLabel="TourAligner" accessible resizeMode="contain"
      source={require('../assets/wordmark.png')} style={s.wordmark} />
    <Text style={s.meta}>Staging</Text>
    <Text accessibilityRole="header" style={s.title}>Sign in</Text>
    <Text style={s.text}>Email</Text>
    <TextInput style={s.input} accessibilityLabel="Email" value={email} onChangeText={setEmail}
      keyboardType="email-address" textContentType="username" autoCapitalize="none" autoCorrect={false} />
    <Text style={s.text}>Password</Text>
    <TextInput style={s.input} accessibilityLabel="Password" value={password} onChangeText={setPassword}
      textContentType="password" autoCapitalize="none" secureTextEntry />
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    <Button primary label={pending ? 'Signing in…' : 'Sign in'} onPress={() => void signIn()}
      disabled={pending || !email.trim() || !password} />
  </ScrollView>;
}

function Account({ userId }: { userId: string }) {
  const load = useCallback(() => api<Bootstrap>(userId, 'bootstrap'), [userId]);
  const { data, error, refresh } = useResource(load);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = useCallback(() => {
    setSelected(null);
    setActionError('Your access changed. Choose a profile to continue.');
    void refresh();
  }, [refresh]);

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
  const profile = data?.profiles.find(p => p.id === selected?.id && p.kind === selected.kind);
  if (profile && !data?.termsVersion)
    return <Backstage key={profile.kind + profile.id} {...{ profile, userId }}
      changeProfile={() => { setSelected(null); setActionError(''); void refresh(); }} onDenied={reset} />;

  return <ScrollView contentContainerStyle={s.content}>
    <Text style={s.meta}>TourAligner Staging</Text>
    <Text accessibilityRole="header" style={s.title}>{data?.termsVersion ? 'Updated Terms and Conditions' : 'Choose a profile'}</Text>
    {error || actionError ? <Text accessibilityRole="alert" style={s.error}>{error || actionError}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading your account…</Text>}
    {data?.termsVersion ? <>
      <Text style={s.text}>To continue using TourAligner, confirm that you have read and agree to the current Terms and Conditions.</Text>
      <Button label="Read the Terms and Conditions" onPress={() => void run(() => Linking.openURL(apiOrigin() + '/terms'))} />
      <Button primary disabled={busy} label="I agree to the Terms and Conditions" onPress={() => void run(accept)} />
    </> : data?.profiles.map(p => <Pressable style={pressableRow(s.row)} accessibilityRole="button" key={p.kind + p.id}
      onPress={() => { setSelected(p); setActionError(''); }}>
      <Text style={s.text}>{p.name}</Text><Text style={s.meta}>{p.kind === 'band' ? 'Artist' : 'Venue'}</Text>
    </Pressable>)}
    {data && !data.termsVersion && !data.profiles.length && <>
      <Text style={s.text}>Set up a profile on the website to use Backstage.</Text>
      <Button label="Open profile setup" onPress={() => void run(() => Linking.openURL(apiOrigin() + '/onboarding'))} />
    </>}
    {(error || data?.profiles.length === 0) && <RefreshButton label="Refresh" disabled={busy} refresh={refresh} />}
    <Button label="Sign out" disabled={busy} onPress={() => void run(async () => {
      const { error } = await staging!.auth.signOut({ scope: 'local' });
      if (error) throw error;
    })} />
  </ScrollView>;
}
