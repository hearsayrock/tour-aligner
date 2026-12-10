import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { AvailableEvent, EventEditor as SavedEditor, ManagedEventList } from '../../../src/lib/event-editor';
import { api, type Profile } from '../lib/api';
import { useProfileAction, useResource } from '../lib/use-resource';
import { Button, RefreshButton, pressableRow, s } from './controls';
import { EventEditor } from './EventEditor';

type Props = { userId: string; profile: Profile; back: () => void; onDenied: () => void };

function eventPath(profile: Profile) {
  return `events?kind=${profile.kind}&profileId=${encodeURIComponent(profile.id)}`;
}

export function AvailableEvents({ userId, profile, back, onDenied }: Props) {
  const path = eventPath(profile) + '&view=available';
  const load = useCallback(() => api<{ events: AvailableEvent[] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  const action = useProfileAction(onDenied);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState('');
  function apply(eventId: string) {
    void action.run(async () => {
      await api(userId, `applications?kind=band&profileId=${profile.id}`, { eventId, bandId: profile.id, note });
      setSelected(null);
      setNote('');
      await refresh();
    });
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Button label="Back to Dashboard" onPress={back} disabled={action.busy} />
    <Text accessibilityRole="header" style={s.title}>Available events</Text>
    <Text style={s.meta}>{profile.name}</Text>
    {(error || action.error) ? <Text accessibilityRole="alert" style={s.error}>{error || action.error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading events…</Text>}
    {data?.events.length === 0 && <Text style={s.meta}>No available events.</Text>}
    {data?.events.map(event => <View key={event.id} style={s.row}>
      <Text accessibilityRole="header" style={s.section}>{event.title}</Text>
      <Text style={s.text}>{event.venue} · {event.event_date} · {event.start_time.slice(0, 5)}</Text>
      <Text style={s.text}>{event.description}</Text>
      <Text style={s.text}>Artists needed · {event.artist_need_description}</Text>
      <Text style={s.meta}>Artist cap · {event.needed_artist_count}</Text>
      <Text style={s.meta}>Attendee capacity · {event.attendee_capacity}</Text>
      {event.genres.length > 0 && <Text style={s.meta}>{event.genres.join(', ')}</Text>}
      {event.membershipLabel ? <Text style={s.text}>
        {event.membershipLabel === 'Applied' ? 'Your application is waiting for the venue.' : event.membershipLabel}
      </Text> : selected === event.id ? <>
        <Text style={s.text}>Application note</Text>
        <TextInput accessibilityLabel="Application note" multiline style={s.input}
          value={note} onChangeText={setNote} editable={!action.busy} />
        <Button primary label={action.busy ? 'Applying…' : 'Send application'} disabled={action.busy || !note.trim()}
          onPress={() => apply(event.id)} />
        <Button label="Cancel" disabled={action.busy} onPress={() => setSelected(null)} />
      </> : <Button label="Apply to event" disabled={action.busy}
        onPress={() => { setSelected(event.id); setNote(''); }} />}
    </View>)}
    <RefreshButton label="Refresh events" disabled={action.busy} refresh={refresh} />
  </ScrollView>;
}

export function VenueEvents({ userId, profile, back, onDenied }: Props) {
  const path = eventPath(profile);
  const load = useCallback(() => api<ManagedEventList>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  const [selected, setSelected] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  function list() {
    setSelected(null);
    void refresh();
  }
  if (selected && data) {
    const props = { path, profile, userId, onDenied, back: list, created: setSelected,
      reload: () => setVersion(v => v + 1), genres: data.genres, capacity: data.capacity };
    return selected === 'new' ? <EventEditor {...props} /> :
      <EditSavedEvent key={selected + version} {...props} id={selected} />;
  }
  return <ScrollView contentContainerStyle={s.content}>
    <Button label="Back to Dashboard" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Venue events</Text>
    <Text style={s.meta}>{profile.name}</Text>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading events…</Text>}
    {data && <Button primary label="Create event" onPress={() => setSelected('new')} />}
    {data?.events.map(event => <Pressable key={event.id} style={pressableRow(s.row)} accessibilityRole="button"
      onPress={() => setSelected(event.id)}>
      <Text style={s.text}>{event.title}</Text>
      <Text style={s.meta}>{event.event_date} · {event.is_public ? 'Public' : 'Private'}</Text>
    </Pressable>)}
    <RefreshButton label="Refresh events" refresh={refresh} />
  </ScrollView>;
}

function EditSavedEvent({ id, ...props }: React.ComponentProps<typeof EventEditor> & { id: string }) {
  const { userId, path, onDenied } = props;
  const load = useCallback(() => api<SavedEditor>(userId, path + '&eventId=' + id), [userId, path, id]);
  const { data, error, refresh } = useResource(load, onDenied);
  if (data) return <EventEditor {...props} existing={{ id, editor: data }} />;
  return <View style={s.content}>
    <Button label="Back to venue events" onPress={props.back} />
    {error ? <>
      <Text accessibilityRole="alert" style={s.error}>{error}</Text>
      <Button label="Reload saved draft" onPress={() => void refresh()} />
    </> : <Text style={s.meta}>Loading event…</Text>}
  </View>;
}
