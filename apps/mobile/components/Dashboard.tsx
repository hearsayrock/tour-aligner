import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { api, type Profile, type Room } from '../lib/api';
import { groupRooms } from '../lib/show-list';
import { useResource } from '../lib/use-resource';
import { AvailableEvents, VenueEvents } from './VenueEvents';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { ShowLogistics } from './ShowLogistics';
import { ArtistInvitation, EventLineup } from './EventInvitations';
import { EventBackstage } from './Backstage';
import { EventCalendar } from './EventCalendar';

type Props = { userId: string; profile: Profile; changeProfile: () => void; onDenied: () => void };

export function Dashboard({ userId, profile, changeProfile, onDenied }: Props) {
  const [screen, setScreen] = useState<
    { name: 'home' | 'available' | 'manage' | 'calendar' } | { name: 'show' | 'lineup' | 'logistics'; room: Room }
  >({ name: 'home' });
  const path = `backstage?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
  const home = () => setScreen({ name: 'home' });
  const props = { userId, profile, onDenied };
  if (screen.name === 'manage') return <VenueEvents {...props} back={home} />;
  if (screen.name === 'available') return <AvailableEvents {...props} back={home} />;
  if (screen.name === 'calendar') return <EventCalendar {...props} back={home} />;
  const open = (room: Room) => setScreen({ name: 'show', room });
  if ('room' in screen) {
    const { room } = screen;
    const back = () => open(room);
    const logistics = () => setScreen({ name: 'logistics', room });
    if (screen.name === 'logistics') return <ShowLogistics {...props} {...{ room, back }} />;
    if (screen.name === 'lineup') return <EventLineup {...props} {...{ room, back }} />;
    if (!room.canChat) return <ArtistInvitation {...props} {...{ room, logistics }} back={home} />;
    return <EventBackstage key={room.id} {...props} {...{ room, path, logistics }} back={home}
      lineup={() => setScreen({ name: 'lineup', room })} />;
  }
  return <ProfileOverview {...props} {...{ open, path, changeProfile }}
    calendar={() => setScreen({ name: 'calendar' })} browse={() => setScreen({ name: profile.kind === 'venue' ? 'manage' : 'available' })} />;
}

function ProfileOverview({ userId, profile, path, changeProfile, onDenied, open, browse, calendar }: Props & {
  path: string; browse: () => void; calendar: () => void; open: (room: Room) => void;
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
        <Text style={s.meta}>{item.canChat ? 'Open Backstage' : 'View invitation'}</Text>
      </Pressable>)}
    </View>)}
    <RefreshButton label="Refresh events" refresh={refresh} />
  </ScrollView>;
}
