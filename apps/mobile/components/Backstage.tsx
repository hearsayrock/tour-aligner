import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { api, ApiError, errorText, type Conversation, type Message, type Profile, type Room } from '../lib/api';
import { groupRooms } from '../lib/show-list';
import { useResource } from '../lib/use-resource';
import { AvailableEvents, VenueEvents } from './VenueEvents';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { ArtistInvitation, EventCalendar, EventLineup } from './EventInvitations';

type Props = { userId: string; profile: Profile; changeProfile: () => void; onDenied: () => void };

export function Backstage({ userId, profile, changeProfile, onDenied }: Props) {
  const [screen, setScreen] = useState<'rooms' | 'available' | 'manage' | 'calendar' | 'lineup'>('rooms');
  const [room, setRoom] = useState<Room | null>(null);
  const path = `backstage?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
  const back = () => setScreen('rooms');
  if (screen === 'manage') return <VenueEvents {...{ userId, profile, back, onDenied }} />;
  if (screen === 'available') return <AvailableEvents {...{ userId, profile, back, onDenied }} />;
  if (screen === 'calendar') return <EventCalendar {...{ userId, profile, back, onDenied }} />;
  if (room && screen === 'lineup') return <EventLineup {...{ room, userId, profile, back, onDenied }} />;
  if (room && !room.canChat) return <ArtistInvitation {...{ room, userId, profile, onDenied }} back={() => setRoom(null)} />;
  if (room) return <Thread key={room.id} {...{ room, userId, profile, path, onDenied }}
    lineup={() => setScreen('lineup')} back={() => setRoom(null)} />;
  return <EventList {...{ userId, profile, path, changeProfile, onDenied }} open={setRoom}
    calendar={() => setScreen('calendar')} browse={() => setScreen(profile.kind === 'venue' ? 'manage' : 'available')} />;
}

function EventList({ userId, profile, path, changeProfile, onDenied, open, browse, calendar }: Props & {
  path: string; browse: () => void; calendar: () => void; open: (room: Room) => void;
}) {
  const load = useCallback(() => api<{ rooms: Room[] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const sections = groupRooms(data?.rooms ?? [], today);
  return <ScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>Backstage</Text>
    <Text style={s.text}>{profile.name}</Text>
    <Button label={profile.kind === 'venue' ? 'Venue events' : 'Available events'} onPress={browse} />
    <Button label="Event calendar" onPress={calendar} />
    <Button label="Switch profile" onPress={changeProfile} />
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading events…</Text>}
    {data?.rooms.length === 0 && <Text style={s.meta}>No Backstage events for this profile.</Text>}
    {sections.filter(section => section.rooms.length > 0).map(section => <View key={section.title} style={s.group}>
      <Text accessibilityRole="header" style={s.section}>{section.title}</Text>
      {section.rooms.map(item => <Pressable accessibilityRole="button" key={item.id} style={pressableRow(s.row)}
        onPress={() => open(item)}>
        <Text style={s.text}>{item.title}</Text>
        <Text style={s.meta}>{item.venueName} · {new Date(item.date + 'T12:00:00').toLocaleDateString(undefined,
          { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
        {item.canChat && item.unread && <Text style={s.text}>Unread messages</Text>}
        <Text style={s.meta}>{item.canChat ? 'Open Backstage' : 'View invitation'}</Text>
      </Pressable>)}
    </View>)}
    <RefreshButton label="Refresh events" refresh={refresh} />
  </ScrollView>;
}

// A tall message is visible when it covers part of the viewport, even if it cannot fit in full.
const viewabilityConfig = { viewAreaCoveragePercentThreshold: 10 };

function Thread({ room, userId, profile, path, back, onDenied, lineup }: {
  room: Room; userId: string; profile: Profile; path: string; back: () => void; onDenied: () => void; lineup: () => void;
}) {
  const load = useCallback(() => api<Conversation>(userId, path + '&eventId=' + room.id), [userId, path, room.id]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  const [draft, setDraft] = useState('');
  const messages = useMemo(() => data ? [...data.messages].reverse() : [], [data]);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const [visibleId, setVisibleId] = useState<string | null>(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const acknowledged = useRef<string | null>(null);
  const [readError, setReadError] = useState('');
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: { item: Message }[] }) => {
    // The inverted list's first visible row is its newest visible message.
    setVisibleId(viewableItems[0]?.item.id ?? null);
  }, []);
  const locked = useRef(false);
  const intent = useRef<{ body: string; id: string } | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', setAppState);
    return () => { mounted.current = false; subscription.remove(); };
  }, []);

  const canChat = data?.canChat;
  useEffect(() => {
    if (!canChat || !visibleId || appState !== 'active' || acknowledged.current === visibleId) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout>;
    async function markRead() {
      if (cancelled || AppState.currentState !== 'active') return;
      try {
        await api(userId, path, { eventId: room.id, messageId: visibleId }, 'PATCH');
        if (!cancelled) {
          acknowledged.current = visibleId;
          setReadError('');
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
        else {
          setReadError(errorText(err));
          retry = setTimeout(markRead, 6000);
        }
      }
    }
    void markRead();
    return () => { cancelled = true; clearTimeout(retry); };
  }, [canChat, visibleId, appState, room.id, userId, path, onDenied]);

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
    {data && !data.canChat && <Text style={s.text}>Return to events to review your invitation.</Text>}
    {data?.canChat && <>
      <Button label={profile.kind === 'venue' ? 'Lineup, applications and invitations' : 'Lineup'} onPress={lineup} disabled={sending} />
      {!data.messages.length && <Text style={s.meta}>No messages yet.</Text>}
      <FlatList inverted data={messages} keyExtractor={item => item.id}
        viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged}
        keyboardShouldPersistTaps="handled" renderItem={({ item }) => <View style={s.row}>
          {!item.system && <Text style={s.meta}>{item.sender}</Text>}
          <Text style={s.text}>{item.body}</Text>
        </View>} />
      {readError ? <Text accessibilityRole="alert" style={s.error}>{readError}</Text> : null}
      <Text style={s.text}>Reply as {profile.name}</Text>
      <TextInput accessibilityLabel={`Reply as ${profile.name}`} style={s.input} value={draft}
        onChangeText={setDraft} editable={!sending} multiline scrollEnabled />
      {sendError ? <Text accessibilityRole="alert" style={s.error}>{sendError}</Text> : null}
      <Button primary label={sending ? 'Sending…' : 'Send'} onPress={() => void send()}
        disabled={sending || !draft.trim()} />
    </>}
  </View>;
}
