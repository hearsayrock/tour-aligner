import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { api, ApiError, errorText, type Conversation, type Message, type Profile, type Room } from '../lib/api';
import { useResource } from '../lib/use-resource';
import { Button, s } from './controls';

// A tall message is visible when it covers part of the viewport, even if it cannot fit in full.
const viewabilityConfig = { viewAreaCoveragePercentThreshold: 10 };

export function EventBackstage({ room, userId, profile, path, back, onDenied, lineup, logistics }: {
  room: Room; userId: string; profile: Profile; path: string; back: () => void; onDenied: () => void; lineup: () => void; logistics: () => void;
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
    <Button label="Back to Dashboard" onPress={back} disabled={sending} />
    <Text accessibilityRole="header" style={s.title}>{room.title}</Text>
    <Text style={s.meta}>{room.venueName} · {room.date}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && <Text style={s.meta}>{error ? 'Checking again…' : 'Loading messages…'}</Text>}
    {data && !data.canChat && <Text style={s.text}>Return to the Dashboard to review your invitation.</Text>}
    {data?.canChat && <>
      <Button label="Pinned logistics" onPress={logistics} disabled={sending} />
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
