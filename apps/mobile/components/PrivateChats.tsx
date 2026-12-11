import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FormScrollView, FormTextInput } from './FormScrollView';
import { useFocusEffect } from 'expo-router';
import type { ChatPage, ChatSummary } from '../../../src/lib/mobile-private-chat';
import { api, ApiError, errorText, type Profile } from '../lib/api';
import { useResource, useProfileAction } from '../lib/use-resource';
import { useChatSend } from '../lib/use-chat-send';
import { cardRadius, colors, pillRadius, spacing, typeSizes } from '../lib/theme';
import { Button, pressableRow, RefreshButton, s } from './controls';
import { ChatMessageRow } from './ChatMessageRow';

type Props = { userId: string; profile: Profile; onDenied: () => void; back: () => void };
type Cursor = NonNullable<ChatPage['earlier']>;
const viewability = { itemVisiblePercentThreshold: 1 };
const badges = {
  unread: { label: 'Unread messages', background: colors.ink, text: colors.surface },
  incoming: { label: 'Incoming request', background: colors['info-tint'], text: colors['info-text'] },
  sent: { label: 'Request sent', background: colors['surface-2'], text: colors.ink },
  declined: { label: 'Denied', background: colors['surface-2'], text: colors.ink },
  blocked: { label: 'Blocked', background: colors['danger-tint'], text: colors['danger-text'] },
};

function ChatBadge({ kind }: { kind: keyof typeof badges }) {
  const badge = badges[kind];
  return <View style={[inboxStyles.badge, { backgroundColor: badge.background }]}>
    {kind === 'unread' && <View accessible={false} style={inboxStyles.unreadDot} />}
    <Text style={[inboxStyles.badgeLabel, { color: badge.text }]}>{badge.label}</Text>
  </View>;
}

export function PrivateChats(props: Props) {
  const [thread, setThread] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  const path = 'chats?' + new URLSearchParams({ kind: props.profile.kind, profileId: props.profile.id });
  return thread ? <Chat key={thread} {...props} path={path + '&threadId=' + thread} threadId={thread} back={() => setThread(null)} />
    : <Inbox key={String(archived)} {...props} path={path + (archived ? '&folder=archived' : '')}
        archived={archived} setArchived={setArchived} open={setThread} />;
}

function Inbox({ userId, profile, onDenied, back, path, open, archived, setArchived }: Props & {
  path: string; open: (id: string) => void; archived: boolean; setArchived: (value: boolean) => void;
}) {
  const load = useCallback(() => api<{ chats: ChatSummary[]; unreadCount: number }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  return <ScrollView contentContainerStyle={s.content}>
    <Button label="Back to Dashboard" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Chats</Text>
    <Text style={s.meta}>{profile.name}</Text>
    <View style={s.choices}>
      {[false, true].map(folder => <Pressable key={String(folder)} accessibilityRole="tab"
        accessibilityState={{ selected: folder === archived }} onPress={() => setArchived(folder)}
        style={pressableRow([s.button, folder === archived && s.selected])}>
        <Text style={s.buttonText}>{folder ? 'Archived' : data?.unreadCount ? `Active (${data.unreadCount})` : 'Active'}</Text>
      </Pressable>)}
    </View>
    {error ? <>
      <Text accessibilityRole="alert" style={s.error}>{error}</Text>
      <RefreshButton label="Try again" refresh={refresh} />
    </> : null}
    {!data && !error && <Text style={s.meta}>Loading chats…</Text>}
    {data?.chats.length === 0 && <Text style={s.meta}>{archived ? 'No archived chats.' : 'No chats yet.'}</Text>}
    {data?.chats.map(chat => <Pressable key={chat.id} accessibilityRole="button" style={pressableRow(inboxStyles.card)} onPress={() => open(chat.id)}>
      <ChatAvatar key={chat.partnerPhoto} name={chat.partner} photo={chat.partnerPhoto} />
      <View style={inboxStyles.details}>
        <View style={inboxStyles.heading}>
          <Text style={[s.section, chat.unread && inboxStyles.bold]}>{chat.partner}</Text>
          {chat.status !== 'accepted' && <ChatBadge kind={chat.status === 'pending'
            ? (chat.incoming ? 'incoming' : 'sent') : chat.status} />}
          {chat.unread && <ChatBadge kind="unread" />}
        </View>
        {!!chat.preview && <Text numberOfLines={2} style={s.text}>{chat.preview}</Text>}
      </View>
    </Pressable>)}
  </ScrollView>;
}

function ChatAvatar({ name, photo }: { name: string; photo: string | null }) {
  const [failed, setFailed] = useState(false);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  return <View aria-hidden style={inboxStyles.avatar}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, inboxStyles.bold]}>{initials}</Text>
    {photo && !failed && <Image accessible={false} source={{ uri: photo }} resizeMode="cover"
      onError={() => setFailed(true)} style={inboxStyles.photo} />}
  </View>;
}

const inboxStyles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing['space-3'], padding: spacing['space-4'],
    borderWidth: 1, borderColor: colors['border-strong'], borderRadius: cardRadius, backgroundColor: colors.surface,
  },
  avatar: {
    width: spacing['space-10'], height: spacing['space-10'], borderRadius: pillRadius,
    backgroundColor: colors['surface-2'], overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  photo: { position: 'absolute', width: '100%', height: '100%', backgroundColor: colors['surface-2'] },
  details: { flex: 1, minWidth: 0, gap: spacing['space-1'] },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing['space-2'] },
  bold: { fontFamily: 'Figtree_700Bold' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: spacing['space-2'],
    borderRadius: pillRadius, maxWidth: '100%',
    paddingHorizontal: spacing['space-2'], paddingVertical: spacing['space-1'],
  },
  unreadDot: { width: spacing['space-2'], height: spacing['space-2'], borderRadius: pillRadius, backgroundColor: colors.brand },
  badgeLabel: { fontFamily: 'Figtree_700Bold', fontSize: typeSizes.caption, flexShrink: 1 },
});

function Chat({ userId, profile, path, threadId, onDenied, back }: Props & { path: string; threadId: string }) {
  const [pages, setPages] = useState<Cursor[]>([]);
  const [options, setOptions] = useState<ChatSummary | null>(null);
  const cursor = pages.at(-1);
  const pagePath = cursor ? path + '&' + new URLSearchParams({ before: cursor.createdAt, beforeId: cursor.id }) : path;
  const load = useCallback(async () => ({ ...await api<ChatPage>(userId, pagePath), path: pagePath }), [userId, pagePath]);
  const { data: loaded, error, refresh } = useResource(load, onDenied, !cursor);
  const data = loaded?.path === pagePath ? loaded : null;
  const messages = useMemo(() => data ? [...data.messages].reverse() : [], [data]);
  const [visible, setVisible] = useState<string | null>(null);
  const onVisible = useCallback(({ viewableItems }: { viewableItems: { item: { id: string } }[] }) =>
    setVisible(viewableItems[0]?.item.id ?? null), []);
  const visibleId = !options && data?.chat.unread && messages.some(m => m.id === visible) ? visible : null;
  const [appState, setAppState] = useState(AppState.currentState);
  const [readError, setReadError] = useState('');
  const read = useRef<string | null>(null);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);
  useFocusEffect(useCallback(() => {
    if (!visibleId || appState !== 'active' || read.current === visibleId) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout>;
    async function acknowledge() {
      if (!active || AppState.currentState !== 'active') return;
      try {
        await api(userId, path, { operation: 'read', threadId, messageId: visibleId });
        if (active) { read.current = visibleId; setReadError(''); }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
        else { setReadError(errorText(err)); retry = setTimeout(acknowledge, 6000); }
      }
    }
    void acknowledge();
    return () => { active = false; clearTimeout(retry); };
  }, [appState, visibleId, userId, path, threadId, onDenied]));

  const action = useProfileAction(onDenied);
  const [draft, setDraft] = useState('');
  const sendOnce = useChatSend();
  async function write(payload: object) {
    try { await api(userId, path, { ...payload, threadId }); }
    catch (err) {
      if (err instanceof ApiError && err.status === 409) await refresh();
      throw err;
    }
  }
  function send() {
    const body = draft.trim();
    void action.run(async () => {
      await sendOnce(body, requestId => write({ operation: 'reply', body, requestId }));
      setDraft('');
      if (cursor) setPages([]); else await refresh();
    });
  }
  const earlier = data?.earlier;
  if (options) return <ChatOptions chat={options} profile={profile} busy={action.busy}
    error={action.error || error} cancel={() => setOptions(null)}
    apply={(operation, note) => void action.run(async () => {
      try {
        await write({ operation, note, controlVersion: options.controlVersion });
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) setOptions(null);
        throw err;
      }
      if (operation === 'archive' || operation === 'unarchive') { back(); return; }
      if (cursor) setPages([]); else await refresh();
      setOptions(null);
    })} />;
  return <View style={[s.page, s.thread]}>
    <View style={s.choices}>
      <Button label="Back to chats" disabled={action.busy} onPress={back} />
      {data && <Button label="Chat options" disabled={action.busy} onPress={() => { setVisible(null); setOptions(data.chat); }} />}
    </View>
    <Text accessibilityRole="header" style={s.title}>{data?.chat.partner ?? 'Private chat'}</Text>
    <Text style={s.meta}>Acting as {profile.name}</Text>
    {error || action.error || readError ? <Text accessibilityRole="alert" style={s.error}>{error || action.error || readError}</Text> : null}
    {!data && (error ? <RefreshButton label="Try again" refresh={refresh} /> : <Text style={s.meta}>Loading messages…</Text>)}
    {data && <>
      <FlatList key={pagePath} style={s.page} inverted data={messages} keyExtractor={item => item.id}
        viewabilityConfig={viewability} onViewableItemsChanged={onVisible} keyboardShouldPersistTaps="handled"
        ListFooterComponent={earlier ? <Button label="Earlier messages" onPress={() => setPages([...pages, earlier])} /> : undefined}
        ListHeaderComponent={cursor ? <Button label="Newer messages" onPress={() => setPages(pages.slice(0, -1))} /> : undefined}
        renderItem={({ item, index }) => <ChatMessageRow message={item} previous={messages[index + 1]} />} />
      {data.chat.incoming ? <Review key={data.chat.requestAt} partner={data.chat.partner} busy={action.busy}
        respond={(decision, note) => void action.run(async () => {
          await write({ operation: 'review', decision, note, requestAt: data.chat.requestAt });
          await refresh();
        })} /> : data.chat.status === 'accepted' ? <>
        <Text style={s.text}>Reply as {profile.name}</Text>
        <FormTextInput accessibilityLabel={'Reply as ' + profile.name} style={s.input} multiline
          value={draft} editable={!action.busy} onChangeText={setDraft} />
        <Button primary label={action.busy ? 'Sending…' : 'Send'} disabled={action.busy || !draft.trim()} onPress={send} />
      </> : <Text style={s.meta}>{data.chat.status === 'pending' ? 'Your private chat request is pending.'
        : data.chat.status === 'blocked' ? 'This private chat is blocked.' : 'This chat request was denied.'}</Text>}
    </>}
  </View>;
}

function ChatOptions({ chat, profile, busy, error, cancel, apply }: {
  chat: ChatSummary; profile: Profile; busy: boolean; error: string; cancel: () => void;
  apply: (action: 'archive' | 'unarchive' | 'block' | 'unblock', note?: string) => void;
}) {
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [note, setNote] = useState('');
  return <FormScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>{chat.partner}</Text>
    <Text style={s.meta}>Acting as {profile.name}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {confirmBlock ? <>
      <Text style={s.section}>Block this private chat?</Text>
      <Text style={s.text}>This stops future messages and requests until you unblock it.</Text>
      <FormTextInput style={s.input} accessibilityLabel="Optional block note" placeholder="Optional note"
        value={note} editable={!busy} onChangeText={setNote} />
      <Button label="Cancel" disabled={busy} onPress={cancel} />
      <Button label="Block chat" busy={busy} disabled={busy} onPress={() => apply('block', note)} />
    </> : <>
      <Button label="Back to chat" disabled={busy} onPress={cancel} />
      <Button label={chat.archived ? 'Unarchive' : 'Archive'} disabled={busy}
        onPress={() => apply(chat.archived ? 'unarchive' : 'archive')} />
      {chat.status === 'accepted' && <Button label="Block chat" disabled={busy} onPress={() => setConfirmBlock(true)} />}
      {chat.canUnblock && <Button label="Unblock chat" disabled={busy} onPress={() => apply('unblock')} />}
    </>}
  </FormScrollView>;
}

function Review({ partner, busy, respond }: {
  partner: string; busy: boolean; respond: (decision: 'accept' | 'deny' | 'deny_and_block', note: string) => void;
}) {
  const [note, setNote] = useState('');
  return <>
    <Text style={s.text}>{partner} wants to chat with you.</Text>
    <FormTextInput style={s.input} accessibilityLabel="Optional reply" placeholder="Optional reply"
      value={note} editable={!busy} onChangeText={setNote} />
    <View style={s.choices}>
      <Button primary label="Allow" disabled={busy} onPress={() => respond('accept', note)} />
      <Button label="Deny" disabled={busy} onPress={() => respond('deny', note)} />
      <Button label="Deny and block" disabled={busy} onPress={() => respond('deny_and_block', note)} />
    </View>
  </>;
}
