import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api, ApiError, errorText, type Profile, type Room } from '../lib/api';
import { useResource } from '../lib/use-resource';
import { Button, s } from './controls';

type ScreenProps = { userId: string; profile: Profile; back: () => void; onDenied: () => void };
type RoomProps = ScreenProps & { room: Room };
type Artist = { id: string; name: string; slug: string };
type Lineup = { lineup: { id: string; name: string; status: string }[]; artists: Artist[]; canInvite: boolean };
type Invitation = { id: string; status: string; invitedAt: string | null; note: string | null };

function profileQuery(profile: Profile) {
  return `kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
}

function useInvitationAction(onDenied: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) {
      if (mounted.current) {
        if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
        else setError(errorText(err));
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return { busy, error, run };
}

export function ArtistInvitation({ userId, profile, room, back, onDenied }: RoomProps) {
  const path = `invitations?${profileQuery(profile)}&eventId=${room.id}&view=invitation`;
  const load = useCallback(() => api<Invitation>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  const action = useInvitationAction(onDenied);
  function respond(response: 'accepted' | 'declined') {
    if (data?.status !== 'invited') return;
    void action.run(async () => {
      await api(userId, path, { eventId: room.id, membershipId: data.id, invitedAt: data.invitedAt, response }, 'PATCH');
      back();
    });
  }
  return <ScrollView contentContainerStyle={s.content}>
    <Button label="Back to events" onPress={back} disabled={action.busy} />
    <Text accessibilityRole="header" style={s.title}>{room.title}</Text>
    <Text style={s.text}>{room.venueName} · {room.date} · {room.startTime.slice(0, 5)}</Text>
    <Text style={s.meta}>Invited artist · {profile.name}</Text>
    {(error || action.error) ? <Text accessibilityRole="alert" style={s.error}>{error || action.error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading invitation…</Text>}
    {data?.status === 'invited' && <>
      <Text style={s.text}>This venue invited you to Backstage. Chat opens once you accept.</Text>
      {data.note ? <Text style={s.text}>{data.note}</Text> : null}
      <Button primary label="Accept invite" disabled={action.busy} onPress={() => respond('accepted')} />
      <Button label="Decline" disabled={action.busy} onPress={() => respond('declined')} />
    </>}
    {data && data.status !== 'invited' && <Text style={s.text}>This invitation is no longer pending.</Text>}
    {(error || action.error) ? <Button label="Refresh invitation" disabled={action.busy} onPress={() => void refresh()} /> : null}
  </ScrollView>;
}

export function EventLineup({ userId, profile, room, back, onDenied }: RoomProps) {
  const path = `invitations?${profileQuery(profile)}&eventId=${room.id}`;
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Artist | null>(null);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => ({
    ...await api<Lineup>(userId, path + '&search=' + encodeURIComponent(search)), search,
  }), [path, userId, search]);
  const { data, error, refresh } = useResource(load, onDenied);
  const action = useInvitationAction(onDenied);
  function find() {
    setSelected(null);
    setNotice('');
    const term = query.trim();
    if (search === term) void refresh();
    else setSearch(term);
  }
  function send() {
    if (!selected) return;
    void action.run(async () => {
      const result = await api<{ status: string }>(userId, path, { eventId: room.id, bandId: selected.id, note });
      setNotice(`${selected.name} · ${result.status}`);
      setSelected(null);
      setNote('');
      await refresh();
    });
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Button label="Back to Backstage" onPress={back} disabled={action.busy} />
    <Text accessibilityRole="header" style={s.title}>Lineup</Text>
    <Text style={s.text}>{room.title}</Text>
    <Text style={s.meta}>{room.venueName} · {room.date}</Text>
    {(error || action.error) ? <Text accessibilityRole="alert" style={s.error}>{error || action.error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading lineup…</Text>}
    {data?.lineup.map(member => <View key={member.id} style={s.row}>
      <Text style={s.text}>{member.name}</Text><Text style={s.meta}>{member.status}</Text>
    </View>)}
    {data?.lineup.length === 0 && <Text style={s.meta}>No artists yet.</Text>}
    {notice ? <Text accessibilityLiveRegion="polite" style={s.text}>{notice}</Text> : null}
    {data?.canInvite && <>
      <Text accessibilityRole="header" style={s.section}>Invite artist</Text>
      <Text style={s.text}>Artist name</Text>
      <TextInput accessibilityLabel="Artist name" style={s.input} value={query} editable={!action.busy}
        returnKeyType="search" onSubmitEditing={find} onChangeText={text => { setQuery(text); setSelected(null); setNote(''); }} />
      <Button label="Find artist" onPress={find} disabled={action.busy || !query.trim()} />
      {data.search && data.search === query.trim() && data.search === search && <>
        {!data.artists.length && <Text style={s.meta}>No eligible artists found.</Text>}
        {data.artists.map(artist => <Pressable key={artist.id} accessibilityRole="button" disabled={action.busy}
          accessibilityState={{ selected: selected?.id === artist.id }} style={[s.row, selected?.id === artist.id && s.selected]}
          onPress={() => { setSelected(artist); setNote(''); setNotice(''); }}>
          <Text style={s.text}>{artist.name}</Text><Text style={s.meta}>/bands/{artist.slug}</Text>
        </Pressable>)}
      </>}
      {selected && <>
        <Text style={s.text}>Invitation note (optional)</Text>
        <TextInput accessibilityLabel="Invitation note" style={s.input} value={note} onChangeText={setNote} multiline editable={!action.busy} />
        <Button primary label={action.busy ? 'Sending…' : `Invite ${selected.name}`} onPress={send} disabled={action.busy} />
      </>}
    </>}
    <Button label="Refresh lineup" disabled={action.busy} onPress={() => void refresh()} />
  </ScrollView>;
}

type CalendarEntry = { id: string; title: string; date: string; subtitle: string; statusLabel: string; meta?: string };

export function EventCalendar({ userId, profile, back, onDenied }: ScreenProps) {
  const path = 'calendar?' + profileQuery(profile);
  const load = useCallback(() => api<{ events: CalendarEntry[] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  return <ScrollView contentContainerStyle={s.content}>
    <Button label="Back to events" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Event calendar</Text>
    <Text style={s.meta}>{profile.name}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading calendar…</Text>}
    {data?.events.length === 0 && <Text style={s.meta}>No events on your calendar.</Text>}
    {data?.events.map(entry => <View key={entry.id} style={s.row}>
      <Text style={s.meta}>{entry.date} · {entry.statusLabel}</Text>
      <Text style={s.text}>{entry.title}</Text><Text style={s.meta}>{entry.subtitle}</Text>
      {entry.meta && <Text style={s.meta}>{entry.meta}</Text>}
    </View>)}
    <Button label="Refresh calendar" onPress={() => void refresh()} />
  </ScrollView>;
}
