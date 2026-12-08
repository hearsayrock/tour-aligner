import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { api, ApiError, errorText, type Conversation, type Profile, type Room } from '../lib/api';
import { useResource } from '../lib/use-resource';
import { Button, s } from './controls';

type Props = { userId: string; profile: Profile; changeProfile: () => void; onDenied: () => void };

export function Backstage({ userId, profile, changeProfile, onDenied }: Props) {
  const [room, setRoom] = useState<Room | null>(null);
  const path = `backstage?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
  const load = useCallback(() => api<{ rooms: Room[] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);

  if (room) return <Thread key={room.id} {...{ room, userId, profile, path, onDenied }}
    back={() => { setRoom(null); void refresh(); }} />;
  return <ScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>Backstage</Text>
    <Text style={s.text}>{profile.name}</Text>
    <Button label="Switch profile" onPress={changeProfile} />
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading events…</Text>}
    {data?.rooms.length === 0 && <Text style={s.meta}>No Backstage events for this profile.</Text>}
    {data?.rooms.map(item => <Pressable accessibilityRole="button" key={item.id} style={s.row}
      onPress={() => setRoom(item)}>
      <Text style={s.text}>{item.title}</Text>
      <Text style={s.meta}>{item.venueName} · {item.date}{!item.canChat && ' · Invited'}</Text>
    </Pressable>)}
    <Button label="Refresh events" onPress={() => void refresh()} />
  </ScrollView>;
}

function Thread({ room, userId, profile, path, back, onDenied }: {
  room: Room; userId: string; profile: Profile; path: string; back: () => void; onDenied: () => void;
}) {
  const load = useCallback(() => api<Conversation>(userId, path + '&eventId=' + room.id), [userId, path, room.id]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const locked = useRef(false);
  const intent = useRef<{ body: string; id: string } | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function send() {
    const body = draft.trim();
    if (locked.current || !data?.canChat || !body) return;
    locked.current = true;
    setSending(true);
    setSendError('');
    try {
      if (intent.current?.body !== body) intent.current = { body, id: randomUUID() };
      await api(userId, path, { eventId: room.id, body, requestId: intent.current.id });
      if (!mounted.current) return;
      intent.current = null;
      setDraft('');
      await refresh();
    } catch (err) {
      if (!mounted.current) return;
      if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
      else setSendError(errorText(err));
    } finally {
      locked.current = false;
      if (mounted.current) setSending(false);
    }
  }

  return <View style={[s.page, s.thread]}>
    <Button label="Back to events" onPress={back} disabled={sending} />
    <Text accessibilityRole="header" style={s.title}>{room.title}</Text>
    <Text style={s.meta}>{room.venueName} · {room.date}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && <Text style={s.meta}>{error ? 'Checking again…' : 'Loading messages…'}</Text>}
    {data && !data.canChat && <Text style={s.text}>Open the event on the website to review your invitation.</Text>}
    {data?.canChat && <>
      {!data.messages.length && <Text style={s.meta}>No messages yet.</Text>}
      <FlatList inverted data={[...data.messages].reverse()} keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled" renderItem={({ item }) => <View style={s.row}>
          {!item.system && <Text style={s.meta}>{item.sender}</Text>}
          <Text style={s.text}>{item.body}</Text>
        </View>} />
      <Text style={s.text}>Reply as {profile.name}</Text>
      <TextInput accessibilityLabel={`Reply as ${profile.name}`} style={s.input} value={draft}
        onChangeText={setDraft} editable={!sending} multiline scrollEnabled />
      {sendError ? <Text accessibilityRole="alert" style={s.error}>{sendError}</Text> : null}
      <Button primary label={sending ? 'Sending…' : 'Send'} onPress={() => void send()}
        disabled={sending || !draft.trim()} />
    </>}
  </View>;
}
