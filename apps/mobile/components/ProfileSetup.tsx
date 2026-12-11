import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { FormChoices, FormScrollView } from './FormScrollView';
import { randomUUID } from 'expo-crypto';
import { artistTypes } from '../../../src/lib/studio/model';
import { api, errorText, type Profile } from '../lib/api';
import { storage } from '../lib/staging';
import { useProfileAction, useResource } from '../lib/use-resource';
import { Field, Notice } from './AccountForms';
import { Button, RefreshButton, s } from './controls';

type Draft = { id: string; name: string; city: string; state: string; artistType: string };
const empty = (): Draft => ({ id: randomUUID(), name: '', city: '', state: '', artistType: 'band' });
type Options = { fullWorkspace: boolean; venues: { id: string; name: string; location_city: string; location_state: string }[];
  pending: { id: string; name: string | null }[] };

// Keep Keychain writes ordered across rapid edits and screen unmounts.
let saving: Promise<unknown> = Promise.resolve();
function ordered<T>(work: () => Promise<T>) {
  const next = saving.then(work, work);
  saving = next.catch(() => {});
  return next;
}

export function ProfileSetup({ userId, back, created, onDenied }: {
  userId: string; back: () => void; created: (profile: Profile) => Promise<void>; onDenied: () => void;
}) {
  const [mode, setMode] = useState<'artist' | 'venue' | 'claim'>('artist');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const load = useCallback(async () => ({
    ...await api<Options>(userId, 'setup?search=' + encodeURIComponent(search)), search,
  }), [userId, search]);
  const options = useResource(load, onDenied);
  const action = useProfileAction(onDenied);
  const [submitted, setSubmitted] = useState(false);
  async function claim(id: string) {
    await api(userId, 'setup', { operation: 'claim', id });
    setSubmitted(true); await options.refresh();
  }
  return <FormScrollView contentContainerStyle={s.content}>
    <Button label="Back to profiles" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Set up a profile</Text>
    {options.data?.fullWorkspace && <View style={s.choices}>{(['artist', 'venue', 'claim'] as const).map(kind =>
      <Button key={kind} disabled={action.busy} primary={kind === mode}
        label={{ artist: 'Artist', venue: 'Add a venue', claim: 'Claim a venue' }[kind]}
        onPress={() => { setMode(kind); setSubmitted(false); }} />)}</View>}
    <Notice message={options.error || action.error} />
    {options.error && <RefreshButton label="Try again" refresh={options.refresh} />}
    {submitted && <Text style={s.text}>Your venue claim is pending review.</Text>}
    {mode === 'claim' && options.data?.fullWorkspace ? <>
      <Field label="Venue name" value={query} onChangeText={setQuery} returnKeyType="done" />
      <Button label="Search venues" disabled={!query.trim()} onPress={() => { Keyboard.dismiss(); setSearch(query.trim()); }} />
      {!!search && options.data.search === search && query.trim() === search && <FormChoices key={search} style={s.group} dismissKeyboard={false}>
        {!options.data.venues.length && <Text style={s.meta}>No venues found.</Text>}
        {options.data.venues.map(venue => <Button key={venue.id}
          disabled={action.busy || options.data!.pending.some(p => p.id === venue.id)}
          label={'Claim ' + [venue.name, venue.location_city, venue.location_state].filter(Boolean).join(', ')}
          onPress={() => void action.run(() => claim(venue.id))} />)}
      </FormChoices>}
    </> : mode !== 'claim' && (mode === 'artist' || options.data?.fullWorkspace) && <CreateProfile key={mode} {...{ userId, mode, created, onDenied }}
      pending={async () => { setSubmitted(true); await options.refresh(); setMode('claim'); }} />}
    {options.data?.pending.map(row => <Text key={row.id} style={s.meta}>{row.name ?? 'Venue claim'} · Pending review</Text>)}
  </FormScrollView>;
}

function CreateProfile({ userId, mode, created, pending, onDenied }: { userId: string; mode: 'artist' | 'venue';
  created: (profile: Profile) => Promise<void>; pending: () => Promise<void>; onDenied: () => void }) {
  const key = 'setup-' + mode + '-' + userId;
  const [draft, setDraft] = useState<Draft | null>(null);
  const current = useRef<Draft | null>(null);
  const [error, setError] = useState('');
  const action = useProfileAction(onDenied);
  const restore = useCallback(async () => {
    const raw = await ordered(() => storage.getItem(key));
    return raw ? JSON.parse(raw) as Draft : empty();
  }, [key]);
  const restored = useResource(restore);
  useEffect(() => {
    if (restored.data && !current.current) { current.current = restored.data; setDraft(restored.data); }
  }, [restored.data]);
  function edit(patch: Partial<Draft>) {
    const next = { ...current.current!, ...patch };
    current.current = next; setDraft(next);
    void ordered(() => storage.setItem(key, JSON.stringify(next))).catch(err => setError(errorText(err)));
  }
  async function submit() {
    if (!draft) return;
    Keyboard.dismiss();
    await ordered(() => storage.setItem(key, JSON.stringify(draft)));
    const result = await api<{ profile?: Profile }>(userId, 'setup', { operation: mode, ...draft });
    if (result.profile) await created(result.profile); else await pending();
    await ordered(() => storage.removeItem(key));
  }
  if (!draft) return <>{restored.error ? <><Notice message={restored.error} /><RefreshButton label="Try again" refresh={restored.refresh} /></>
    : <Text style={s.meta}>Loading profile setup…</Text>}</>;
  return <><Field label={mode === 'artist' ? 'Artist name' : 'Venue name'} maxLength={160} value={draft.name}
    editable={!action.busy} returnKeyType="done" onChangeText={name => edit({ name })} />
    {mode === 'artist' && <View style={s.choices}>{Object.entries(artistTypes).map(([artistType, label]) =>
      <Button key={artistType} label={label} primary={draft.artistType === artistType} disabled={action.busy} onPress={() => edit({ artistType })} />)}</View>}
    <Field label="City" value={draft.city} maxLength={160} editable={!action.busy} returnKeyType="done" onChangeText={city => edit({ city })} />
    <Field label="State" value={draft.state} maxLength={2} editable={!action.busy} returnKeyType="done"
      autoCapitalize="characters" onChangeText={state => edit({ state })} />
    {mode === 'venue' && <Text style={s.meta}>Venue claims are reviewed before you can manage the venue.</Text>}
    <Notice message={error || action.error} />
    <Button primary label={mode === 'artist' ? 'Create artist profile' : 'Submit venue for review'}
      disabled={action.busy || !draft.name.trim() || (mode === 'venue' && (!draft.city.trim() || !draft.state.trim()))}
      onPress={() => void action.run(submit)} /></>;
}
