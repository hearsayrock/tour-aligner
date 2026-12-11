import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { api, type Profile, type Room } from '../lib/api';
import { groupRooms } from '../lib/show-list';
import { useResource } from '../lib/use-resource';
import { AvailableEvents, VenueEvents } from './VenueEvents';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { Show } from './Show';
import { Discovery } from './Discovery';
import { EventCalendar } from './EventCalendar';
import { PrivateChats } from './PrivateChats';

type Props = { userId: string; profile: Profile; changeProfile: () => void; openAccount: () => void; onDenied: () => void };

export function Dashboard({ userId, profile, changeProfile, openAccount, onDenied }: Props) {
  const [screen, setScreen] = useState<
    { name: 'home' | 'available' | 'manage' | 'calendar' | 'discovery' | 'chats' } | { name: 'show'; eventId: string }
  >({ name: 'home' });
  const path = `backstage?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
  const home = () => setScreen({ name: 'home' });
  const props = { userId, profile, onDenied };
  if (screen.name === 'manage') return <VenueEvents {...props} back={home} />;
  if (screen.name === 'available') return <AvailableEvents {...props} back={home} />;
  if (screen.name === 'calendar') return <EventCalendar {...props} back={home} />;
  if (screen.name === 'discovery') return <Discovery {...props} back={home} />;
  if (screen.name === 'chats') return <PrivateChats {...props} back={home} />;
  const open = (room: Room) => setScreen({ name: 'show', eventId: room.id });
  if (screen.name === 'show') return <Show key={screen.eventId} {...props} eventId={screen.eventId} back={home} />;
  return <ProfileOverview {...props} {...{ open, path, changeProfile, openAccount }}
    chats={() => setScreen({ name: 'chats' })}
    discover={() => setScreen({ name: 'discovery' })} calendar={() => setScreen({ name: 'calendar' })} browse={() => setScreen({ name: profile.kind === 'venue' ? 'manage' : 'available' })} />;
}

function ProfileOverview({ userId, profile, path, changeProfile, openAccount, onDenied, open, browse, calendar, discover, chats }: Props & {
  chats: () => void;
  path: string; discover: () => void; browse: () => void; calendar: () => void; open: (room: Room) => void;
}) {
  const load = useCallback(() => api<{ rooms: Room[] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const sections = groupRooms(data?.rooms ?? [], today);
  return <ScrollView contentContainerStyle={s.content}>
    <Text accessibilityRole="header" style={s.title}>Dashboard</Text>
    <Text style={s.text}>{profile.name}</Text>
    <Button primary label="Event calendar" onPress={calendar} />
    <Button label={profile.kind === 'venue' ? 'Venue events' : 'Available events'} onPress={browse} />
    <Button label="Discover" onPress={discover} />
    <DashboardChats userId={userId} profile={profile} onDenied={onDenied} open={chats} />
    <Button label="Account" onPress={openAccount} />
    <Button label="Switch profile" onPress={changeProfile} />
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading events…</Text>}
    {data?.rooms.length === 0 && <Text style={s.meta}>No shows or invitations to open.</Text>}
    {sections.filter(section => section.rooms.length > 0).map(section => <View key={section.title} style={s.group}>
      <Text accessibilityRole="header" style={s.section}>{section.title}</Text>
      {section.rooms.map(item => <Pressable accessibilityRole="button" key={item.id} style={pressableRow(s.row)}
        onPress={() => open(item)}>
        <Text style={s.text}>{item.title}</Text>
        <Text style={s.meta}>{item.venueName} · {new Date(item.date + 'T12:00:00').toLocaleDateString(undefined,
          { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
        {item.canChat && item.unread && <Text style={s.text}>Unread messages</Text>}
        <Text style={s.meta}>{item.canChat ? 'View event' : 'Invited'}</Text>
      </Pressable>)}
    </View>)}
    <RefreshButton label="Refresh events" refresh={refresh} />
  </ScrollView>;
}

function DashboardChats({ userId, profile, onDenied, open }: Pick<Props, 'userId' | 'profile' | 'onDenied'> & { open: () => void }) {
  const path = 'chats?' + new URLSearchParams({ kind: profile.kind, profileId: profile.id, view: 'attention' });
  const load = useCallback(() => api<{ count: number }>(userId, path), [userId, path]);
  const { data, error } = useResource(load, onDenied, true);
  const count = data?.count ?? 0;
  return <>
    <Button label="Chats" onPress={open} badge={count}
      accessibilityLabel={count ? `Chats, ${count} ${count === 1 ? 'conversation needs' : 'conversations need'} attention` : 'Chats'} />
    {error ? <Text accessibilityRole="alert" style={s.error}>Could not refresh chat activity.</Text> : null}
  </>;
}
