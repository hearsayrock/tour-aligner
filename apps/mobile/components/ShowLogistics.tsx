import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { FormScrollView, FormTextInput } from './FormScrollView';
import type { LogisticsEdits, LogisticsField, LogisticsValues } from '../../../src/lib/show-logistics';
import { api, type Profile, type Room } from '../lib/api';
import { useProfileAction, useResource } from '../lib/use-resource';
import { Button, RefreshButton, s } from './controls';

export function ShowLogistics({ userId, profile, room, back, onDenied }: {
  userId: string; profile: Profile; room: Room; back: () => void; onDenied: () => void;
}) {
  const path = 'logistics?kind=' + profile.kind + '&profileId=' + profile.id + '&eventId=' + room.id;
  const load = useCallback(() => api<{ logistics: LogisticsValues; fields: [LogisticsField, string][] }>(userId, path), [userId, path]);
  const { data, error, refresh } = useResource(load, onDenied);
  const action = useProfileAction(onDenied);
  const [edits, setEdits] = useState<LogisticsEdits | null>(null);
  const [notice, setNotice] = useState('');
  const visible = data?.fields.filter(([key]) => data.logistics[key]) ?? [];
  function save() {
    void action.run(async () => {
      await api(userId, path, { fields: edits }, 'PATCH');
      setEdits(null);
      setNotice('Logistics saved.');
      await refresh();
    });
  }
  return <FormScrollView contentContainerStyle={s.content}>
    <Button label={room.canChat ? 'Back to Backstage' : 'Back to invitation'} onPress={back} disabled={action.busy} />
    <Text accessibilityRole="header" style={s.title}>Pinned logistics</Text>
    <Text style={s.text}>{room.title}</Text>
    <Text style={s.meta}>{room.venueName} · {room.date}</Text>
    {(error || action.error) && <Text accessibilityRole="alert" style={s.error}>{error || action.error}</Text>}
    {!data && !error && <Text style={s.meta}>Loading logistics…</Text>}
    {data && (edits !== null ? <>
      {data.fields.map(([field, label]) => <View key={field} style={s.group}>
        <Text style={s.text}>{label}</Text>
        <FormTextInput accessibilityLabel={label} multiline style={s.input} editable={!action.busy}
          value={edits[field] ?? data.logistics[field] ?? ''}
          onChangeText={value => setEdits(current => ({ ...current, [field]: value }))} />
      </View>)}
      <Button primary label={action.busy ? 'Saving…' : 'Save logistics'} onPress={save}
        disabled={action.busy || !Object.keys(edits).length} />
      <Button label="Cancel" onPress={() => setEdits(null)} disabled={action.busy} />
    </> : <>
      {visible.length === 0 && <Text style={s.meta}>No pinned logistics yet.</Text>}
      {visible.map(([field, label]) => <View key={field} style={s.row}>
        <Text style={s.section}>{label}</Text><Text selectable style={s.text}>{data.logistics[field]}</Text>
      </View>)}
      {profile.kind === 'venue' && <Button label="Edit logistics" onPress={() => { setEdits({}); setNotice(''); }} />}
      {notice && <Text accessibilityLiveRegion="polite" style={s.text}>{notice}</Text>}
    </>)}
    <RefreshButton label="Refresh logistics" refresh={refresh} disabled={action.busy} />
  </FormScrollView>;
}
