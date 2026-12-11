import { useState } from 'react';
import { Text, View } from 'react-native';
import { FormTextInput } from './FormScrollView';
import { api } from '../lib/api';
import { useProfileAction } from '../lib/use-resource';
import { Button, s } from './controls';

export type CalendarBlock = { id: string; unavailable_date: string; reason: string | null };

export function CalendarAvailability({ userId, path, date, block, refresh, onDenied }: {
  userId: string; path: string; date: string; block?: CalendarBlock;
  refresh: () => Promise<boolean>; onDenied: () => void;
}) {
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const action = useProfileAction(onDenied);
  function update() {
    void action.run(async () => {
      setNotice('');
      if (block) await api(userId, path, { id: block.id, date }, 'DELETE');
      else await api(userId, path, { date, reason });
      setReason('');
      if (await refresh()) setNotice(block ? date + ' is available again.' : date + ' marked unavailable.');
    });
  }
  return <View style={s.group}>
    <Text style={s.text}>{block ? 'Unavailable' : 'Available'}</Text>
    {block ? (block.reason && <Text style={s.meta}>{block.reason}</Text>) : <>
      <Text style={s.text}>Reason (optional)</Text>
      <FormTextInput accessibilityLabel="Reason" style={s.input} value={reason} onChangeText={setReason} editable={!action.busy} />
    </>}
    <Button primary label={action.busy ? 'Updating…' : block ? 'Mark this date available' : 'Mark date unavailable'}
      disabled={action.busy} onPress={update} />
    {action.error && <Text accessibilityRole="alert" style={s.error}>{action.error}</Text>}
    {notice && <Text accessibilityLiveRegion="polite" style={s.text}>{notice}</Text>}
  </View>;
}
