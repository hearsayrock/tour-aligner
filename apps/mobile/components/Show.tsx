import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { FormScrollView } from './FormScrollView';
import type { ShowOverview } from '../../../src/lib/mobile-discovery';
import { api, type Profile, type Room } from '../lib/api';
import { useResource } from '../lib/use-resource';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { EventBackstage } from './Backstage';
import { ArtistInvitation, EventLineup } from './EventInvitations';
import { ShowLogistics } from './ShowLogistics';
import { NativePublicPage } from './NativePublicPage';
import { useRouter } from 'expo-router';
import { ApplicationForm } from './ApplicationForm';

type Props = { userId: string; profile: Profile; onDenied: () => void };
export function Show({ eventId, back, initialTab = 'Event', choose, ...props }: Props & { eventId: string; back: () => void; initialTab?: 'Event' | 'Backstage'; choose?: () => void }) {
  const { userId, profile, onDenied } = props;
  const router = useRouter();
  const query = `kind=${profile.kind}&profileId=${profile.id}`;
  const load = useCallback(() => api<ShowOverview>(userId, `shows?${query}&eventId=${eventId}`), [userId, query, eventId]);
  const { data, error, refresh } = useResource(load, onDenied, true);
  const [tab, setTab] = useState<'Event' | 'Backstage'>(initialTab);
  const [panel, setPanel] = useState<'main' | 'lineup' | 'logistics'>('main');
  const backstage = data?.backstage && tab === 'Backstage';
  const room: Room | undefined = data ? {
    id: data.id, title: data.title, venueName: data.venueName, date: data.date, startTime: data.startTime,
    status: data.status, canChat: data.backstage === 'room', unread: false,
  } : undefined;
  const main = () => setPanel('main');
  const logistics = () => setPanel('logistics');
  if (backstage && room && panel === 'logistics') return <ShowLogistics {...props} room={room} back={main} />;
  if (backstage && room && panel === 'lineup' && data.backstage === 'room') return <EventLineup {...props} room={room} back={main} />;
  if (data?.publicSlug && !backstage) {
    const slug = data.publicSlug;
    return <NativePublicPage key={[slug, profile.id, data.membership, data.backstage, data.canApply].join('/')}
      directory="events" embedded {...{ slug, userId, profile, onDenied, back }}
      choose={choose ?? (() => router.push({ pathname: '/[directory]/[slug]', params: { directory: 'events', slug, selectProfile: '1' } }))}
      onBackstage={() => { if (data.backstage) { setTab('Backstage'); main(); } }} />;
  }
  return <View style={s.page}>
    <View style={s.showNav}>
      <Button label="Back" onPress={back} />
      {data && <View accessibilityRole="tablist" style={s.choices}>
        {(['Event', 'Backstage'] as const).filter(name => name === 'Event' || !!data.backstage).map(name => {
          const selected = name === (backstage ? 'Backstage' : 'Event');
          return <Pressable key={name} accessibilityRole="tab" aria-selected={selected} accessibilityState={{ selected }}
            style={pressableRow([s.button, selected && s.selected])} onPress={() => { setTab(name); main(); }}>
            <Text style={s.buttonText}>{name}</Text>
          </Pressable>;
        })}
      </View>}
    </View>
    {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
    {backstage && room ? data.backstage === 'invitation'
      ? <ArtistInvitation {...props} room={room} logistics={logistics} back={back} />
      : <EventBackstage {...props} room={room} path={'backstage?' + query} logistics={logistics} lineup={() => setPanel('lineup')} />
      : <FormScrollView contentContainerStyle={s.content}>
        {!data && !error && <Text style={s.meta}>Loading event…</Text>}
        {data && <>
          <Text accessibilityRole="header" style={s.title}>{data.title}</Text>
          <Text style={s.text}>{data.venueName} · {data.location}</Text>
          <Text style={s.text}>{data.date} · {data.startTime.slice(0, 5)}</Text>
          <Text style={s.meta}>{profile.name} · {data.membership ?? (data.status[0].toUpperCase() + data.status.slice(1))}</Text>
          {data.description ? <Text style={s.text}>{data.description}</Text> : null}
          {data.genres.length > 0 && <Text style={s.meta}>{data.genres.join(', ')}</Text>}
          <Text style={s.meta}>Attendee capacity · {data.capacity}</Text>
          {data.artistNeed ? <Text style={s.text}>Artists needed · {data.artistNeed}</Text> : null}
          {data.lineup && data.lineup.length > 0 && <Text style={s.text}>Lineup · {data.lineup.join(', ')}</Text>}
          {data.canApply && <ApplicationForm {...props} eventId={eventId} refresh={refresh} />}
        </>}
        <RefreshButton label="Refresh event" refresh={refresh} />
      </FormScrollView>}
  </View>;
}
