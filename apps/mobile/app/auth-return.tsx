import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { FormScrollView } from '../components/FormScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { finishAuth, pendingDestination } from '../lib/native-auth';
import { errorText } from '../lib/api';
import { PasswordForm, Notice } from '../components/AccountForms';
import { Button, s } from '../components/controls';
import { useMobileSession } from '../lib/session';

export default function AuthReturn() {
  const params = useLocalSearchParams<{ attempt: string; code: string; sb_flow_id: string }>();
  const { attempt = '', code = '', sb_flow_id: flowId = '' } = params;
  return <Callback key={JSON.stringify([attempt, code, flowId])} {...{ attempt, code, flowId }} />;
}

function Callback({ attempt, code, flowId }: { attempt: string; code: string; flowId: string }) {
  const router = useRouter();
  const { userId } = useMobileSession();
  const [error, setError] = useState('');
  const [destination, setDestination] = useState('/');
  const [recovery, setRecovery] = useState<{ userId: string; destination: string } | null>(null);
  const flight = useRef<{ key: string; result: ReturnType<typeof finishAuth> } | null>(null);
  useEffect(() => {
    let active = true;
    const key = JSON.stringify([attempt, code, flowId]);
    if (flight.current?.key !== key) flight.current = { key, result: finishAuth(attempt, code, flowId) };
    void flight.current.result.then(result => {
      if (!active) return;
      if (result.kind === 'recovery') setRecovery(result);
      else router.replace((result.kind === 'link' ? '/?openAccount=1' : result.destination) as Href);
    }, async err => {
      const path = await pendingDestination(attempt).catch(() => '/');
      if (active) { setDestination(path); setError(errorText(err)); }
    });
    return () => { active = false; };
  }, [attempt, code, flowId, router]);
  const retryPath = destination + (destination.includes('?') ? '&' : '?') + 'authMode=';
  return <SafeAreaView style={s.page}><FormScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>{recovery ? 'Reset password' : 'Account access'}</Text>
    {recovery && <PasswordForm userId={recovery.userId} done={() => router.replace(recovery.destination as Href)} />}
    {!error && !recovery && <Text style={s.meta}>Checking your link…</Text>}
    {!!error && <>
      <Notice message={error} />
      {userId ? <Button label="Continue to account" onPress={() => router.replace('/?openAccount=1')} /> : <>
        <Button label="Request a password reset" onPress={() => router.replace((retryPath + 'recovery') as Href)} />
        <Button label="Resend confirmation email" onPress={() => router.replace((retryPath + 'confirm') as Href)} />
        <Button label="Back to sign in" onPress={() => router.replace(destination as Href)} />
      </>}
    </>}
  </FormScrollView></SafeAreaView>;
}
