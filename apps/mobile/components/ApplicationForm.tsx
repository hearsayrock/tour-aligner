import { useState } from 'react';
import { Text } from 'react-native';
import { FormChoices, FormTextInput } from './FormScrollView';
import { api, type Profile } from '../lib/api';
import { useProfileAction } from '../lib/use-resource';
import { Button, s } from './controls';

export function ApplicationForm({ userId, profile, eventId, onDenied, refresh, initiallyOpen = false }: {
  userId: string; profile: Profile; eventId: string; onDenied: () => void; refresh: () => Promise<boolean>; initiallyOpen?: boolean;
}) {
  const action = useProfileAction(onDenied);
  const [open, setOpen] = useState(initiallyOpen);
  const [note, setNote] = useState('');
  function submit() {
    void action.run(async () => {
      await api(userId, `applications?kind=band&profileId=${profile.id}`, { eventId, bandId: profile.id, note });
      setNote('');
      setOpen(false);
      await refresh();
    });
  }
  return <>
    {action.error ? <Text style={s.error} accessibilityRole="alert">{action.error}</Text> : null}
    {open ? <FormChoices style={s.group}>
      <Text style={s.text}>Application note</Text>
      <FormTextInput accessibilityLabel="Application note" multiline style={s.input} value={note} onChangeText={setNote} editable={!action.busy} />
      <Button primary label={action.busy ? 'Applying…' : 'Send application'} disabled={action.busy || !note.trim()} onPress={submit} />
      <Button label="Cancel" disabled={action.busy} onPress={() => setOpen(false)} />
    </FormChoices> : <Button label="Apply to event" onPress={() => setOpen(true)} />}
  </>;
}
