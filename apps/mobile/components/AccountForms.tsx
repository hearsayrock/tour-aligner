import { useCallback, useState } from 'react';
import { Image, Linking, Switch, Text, View, type TextInputProps } from 'react-native';
import { FormScrollView, FormTextInput } from './FormScrollView';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { TERMS_DOCUMENT_VERSION } from '../../../src/lib/legal';
import { emailAlreadyRegistered, existingEmailMessage, forgotPasswordLabel } from '../../../src/lib/signup-result';
import { api, apiOrigin } from '../lib/api';
import { authSettings, staging } from '../lib/staging';
import { clearRecovery, startAuth, providerAuth, providers, type Provider } from '../lib/native-auth';
import { useProfileAction, useResource } from '../lib/use-resource';
import { Button, RefreshButton, s } from './controls';

const stay = () => {};
function useReturnPath() {
  const path = usePathname();
  const { returnAction, date } = useLocalSearchParams<{ returnAction?: string; date?: string }>();
  return path + '?' + new URLSearchParams({ returnAction: returnAction ?? '', date: date ?? '' });
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={s.group}><Text style={s.text}>{label}</Text>
    <FormTextInput accessibilityLabel={label} style={s.input} {...props} /></View>;
}
export function Toggle({ label, value, change, disabled }: { label: string; value: boolean; change: (v: boolean) => void; disabled?: boolean }) {
  return <View style={s.choices}><Text style={s.text}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={change} disabled={disabled} /></View>;
}
export function Notice({ message }: { message: string }) {
  return message ? <Text accessibilityRole="alert" style={s.error}>{message}</Text> : null;
}

export function LinkProviders({ owner }: { owner: string }) {
  const load = useCallback(async () => {
    const [settings, identities] = await Promise.all([authSettings(), staging!.auth.getUserIdentities()]);
    if (identities.error) throw identities.error;
    const linked = identities.data.identities.map(identity => identity.provider);
    return (Object.keys(providers) as Provider[]).filter(provider => settings.external[provider] && !linked.includes(provider));
  }, []);
  const { data, error, refresh } = useResource(load);
  return <><Notice message={error} />
    {error && <RefreshButton label="Try again" refresh={refresh} />}
    <ProviderOptions owner={owner} available={data ?? []} /></>;
}
function ProviderOptions({ owner, available }: { owner: string | null; available: Provider[] }) {
  const path = useReturnPath();
  const router = useRouter();
  const action = useProfileAction(stay);
  return <><Notice message={action.error} />
    {available.map(provider =>
      <Button key={provider} disabled={action.busy}
        label={(owner ? 'Link ' : 'Continue with ') + providers[provider]}
        onPress={() => void action.run(async () => {
          const params = await providerAuth(provider, path, owner);
          if (params) router.replace({ pathname: '/auth-return', params });
        })} />)}
  </>;
}

export function PasswordForm({ userId, done }: { userId: string; done: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const action = useProfileAction(stay);
  return <><Field label="New password" value={password} onChangeText={setPassword} textContentType="newPassword" secureTextEntry />
    <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry />
    <Notice message={action.error} />
    <Button primary label="Update password" disabled={action.busy || !password || !confirm} onPress={() => void action.run(async () => {
      if (password.length < 8) throw new Error('Password must be at least 8 characters.');
      if (password !== confirm) throw new Error('Passwords do not match.');
      if ((await staging!.auth.getSession()).data.session?.user.id !== userId) throw new Error('Sign in again to continue.');
      const { error } = await staging!.auth.updateUser({ password });
      if (error) throw error;
      await clearRecovery();
      setPassword(''); setConfirm(''); done();
    })} /></>;
}

const titles = { signin: 'Sign in', signup: 'Create account', confirm: 'Resend confirmation email', recovery: 'Reset password', waitlist: 'Join the waiting list' };
type Mode = keyof typeof titles;
export function SignIn() {
  const path = useReturnPath();
  const { authMode } = useLocalSearchParams();
  const [mode, setMode] = useState<Mode>(authMode === 'recovery' || authMode === 'confirm' ? authMode : 'signin');
  const [sent, setSent] = useState(false);
  const [duplicateAddress, setDuplicateAddress] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [gripe, setGripe] = useState('');
  const settings = useResource(authSettings);
  const action = useProfileAction(stay);
  function choose(next: Mode) {
    void action.run(async () => { setMode(next); setSent(false); setDuplicateAddress(''); setPassword(''); setConfirm(''); });
  }
  async function submit() {
    setDuplicateAddress('');
    const auth = staging!.auth;
    const address = email.trim();
    if (mode === 'waitlist') {
      await api(null, 'waitlist', { email: address, bookingProcessGripe: gripe });
    } else if (mode === 'signin') {
      const { error } = await auth.signInWithPassword({ email: address, password });
      if (error) throw error;
      return;
    } else if (mode === 'signup' && !sent) {
      if (password !== confirm) throw new Error('Passwords do not match.');
      const result = await auth.signUp({ email: address, password, options: {
        emailRedirectTo: await startAuth('signup', path), data: { full_name: name.trim(), terms_document_version: TERMS_DOCUMENT_VERSION },
      } });
      if (emailAlreadyRegistered(result)) { setDuplicateAddress(address); return; }
      if (result.error) throw result.error;
    } else if (mode === 'signup' || mode === 'confirm') {
      const { error } = await auth.resend({ type: 'signup', email: address, options: { emailRedirectTo: await startAuth('signup', path) } });
      if (error) throw error;
    } else {
      const { error } = await auth.resetPasswordForEmail(address, { redirectTo: await startAuth('recovery', path) });
      if (error) throw error;
    }
    setSent(true); setPassword(''); setConfirm('');
  }
  const disabled = action.busy || !email.trim() || (!sent && ((mode === 'signin' && !password) ||
    (mode === 'signup' && (!name.trim() || !agreed || password.length < 8 || !confirm))));
  return <FormScrollView contentContainerStyle={s.content}>
    <Image accessibilityLabel="TourAligner" accessible resizeMode="contain" source={require('../assets/wordmark.png')} style={s.wordmark} />
    <Text style={s.meta}>Staging</Text>
    <Text accessibilityRole="header" style={s.title}>{sent ? mode === 'waitlist' ? 'You’re on the waiting list' : 'Check your email' : titles[mode]}</Text>
    {sent ? <Text style={s.text}>{mode === 'waitlist' ? 'We’ll send updates to ' + email.trim() + '.' : 'Open the link sent to ' + email.trim() + ' on this iPhone.'}</Text> : <>
      {mode === 'signin' && <>
        <Notice message={settings.error} />
        {settings.error && <RefreshButton label="Try again" refresh={settings.refresh} />}
        <ProviderOptions owner={null} available={(Object.keys(providers) as Provider[]).filter(provider => settings.data?.external[provider])} />
      </>}
      {mode === 'signup' && <Field label="Your name" value={name} onChangeText={setName} textContentType="name" />}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
      {(mode === 'signin' || mode === 'signup') && <Field label="Password" value={password} onChangeText={setPassword}
        textContentType={mode === 'signin' ? 'password' : 'newPassword'} secureTextEntry />}
      {mode === 'signup' && <>
        <Text style={s.meta}>At least 8 characters</Text>
        <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry />
        <Button label="Read the Terms and Conditions" onPress={() => void action.run(() => Linking.openURL(apiOrigin() + '/terms'))} />
        <Toggle label="I agree to the Terms and Conditions" value={agreed} change={setAgreed} />
      </>}
      {mode === 'waitlist' && <Field label="What’s tough about booking shows? (optional)" value={gripe} maxLength={2000} onChangeText={setGripe} />}
    </>}
    <Notice message={action.error} />
    {duplicateAddress && duplicateAddress === email.trim() ? <>
      <Notice message={existingEmailMessage} />
      <Button label={forgotPasswordLabel} disabled={action.busy} onPress={() => choose('recovery')} />
    </> : null}
    {(!sent || mode !== 'waitlist') && <Button primary disabled={disabled} label={sent ? 'Send another link' : titles[mode]} onPress={() => void action.run(submit)} />}
    {mode === 'signin' ? <>{(['signup', 'recovery', 'waitlist'] as const).filter(next => next !== 'signup' || (settings.data && !settings.data.disable_signup)).map(next =>
      <Button key={next} disabled={action.busy} label={next === 'recovery' ? 'Forgot password?' : titles[next]} onPress={() => choose(next)} />)}</>
      : <Button disabled={action.busy} label="Back to sign in" onPress={() => choose('signin')} />}
  </FormScrollView>;
}

