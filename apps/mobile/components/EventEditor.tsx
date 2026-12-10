import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { randomUUID } from 'expo-crypto';
import type { EventEditor as SavedEditor, EventFields, GenreOption } from '../../../src/lib/event-editor';
import { api, ApiError, errorText, type Profile } from '../lib/api';
import { Button, pressableRow, s } from './controls';

type Props = {
  userId: string; profile: Profile; path: string; genres: GenreOption[]; capacity: number | null;
  existing?: { id: string; editor: SavedEditor }; back: () => void; created: (id: string) => void;
  reload: () => void; onDenied: () => void;
};

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function Schedule({ fields, change, disabled }: {
  fields: EventFields; change: (key: keyof EventFields, value: string) => void; disabled: boolean;
}) {
  const [mode, setMode] = useState<'date' | 'time' | null>(null);
  const day = new Date(fields.event_date + 'T12:00:00');
  const time = new Date('2000-01-15T' + fields.start_time + ':00');
  const validDay = Number.isFinite(day.getTime());
  const validTime = Number.isFinite(time.getTime());
  const pickerDay = validDay ? day : new Date();
  const pickerTime = validTime ? time : new Date('2000-01-15T20:00:00');
  return <>
    <Button label={validDay ? 'Event date · ' + day.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Choose event date'}
      disabled={disabled} onPress={() => setMode('date')} />
    <Button label={validTime ? 'Show start time · ' + time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Choose show start time'}
      disabled={disabled} onPress={() => setMode('time')} />
    {mode && !disabled && <View>
      <DateTimePicker mode={mode} value={mode === 'date' ? pickerDay : pickerTime}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant="light"
        accessibilityLabel={mode === 'date' ? 'Event date' : 'Show start time'}
        onDismiss={() => setMode(null)} onValueChange={(_, value) => {
          if (Platform.OS !== 'ios') setMode(null);
          if (mode === 'date') change('event_date', localDate(value));
          else change('start_time', [value.getHours(), value.getMinutes()].map(n => String(n).padStart(2, '0')).join(':'));
        }} />
      {Platform.OS === 'ios' && <Button label="Done" onPress={() => setMode(null)} />}
    </View>}
  </>;
}

export function EventEditor({ userId, profile, path, genres, capacity, existing, back, created, reload, onDenied }: Props) {
  const [fields, setFields] = useState<EventFields>(() => existing?.editor.fields ?? {
    title: '', description: '', event_date: localDate(new Date()), start_time: '20:00',
    artist_need_description: '', attendee_capacity: String(capacity ?? 100), needed_artist_count: '3',
  });
  const [selected, setSelected] = useState<string[]>(existing?.editor.genres ?? []);
  const [revision, setRevision] = useState(existing?.editor.revision ?? 0);
  const [updatedAt] = useState(existing?.editor.updatedAt);
  const [requestId] = useState(randomUUID);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  function change(key: keyof EventFields, value: string) {
    setNotice('');
    setEdited(true);
    setFields(current => ({ ...current, [key]: value }));
  }
  async function submit(action: 'save' | 'publish' | 'activate') {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const form = { fields, genres: selected };
      if (!existing) {
        const event = await api<{ id: string }>(userId, path, { ...form, requestId });
        created(event.id);
        return;
      }
      const base = { eventId: existing.id, updatedAt };
      if (action === 'activate') {
        await api(userId, path, { ...base, operation: 'activate', revision }, 'PATCH');
        back();
        return;
      }
      const publish = action === 'publish';
      const saved = await api<{ revision: number }>(userId, path,
        { ...base, ...form, operation: 'save', revision, publicOnPublish: publish }, 'PATCH');
      setRevision(saved.revision);
      setEdited(false);
      if (publish) {
        await api(userId, path, { ...base, operation: 'publish', revision: saved.revision }, 'PATCH');
        back();
      } else setNotice('Draft saved.');
    } catch (err) {
      if (err instanceof ApiError && [401, 403, 428].includes(err.status)) onDenied();
      else setError(errorText(err));
    } finally { locked.current = false; setBusy(false); }
  }
  function field(key: keyof EventFields, label: string, multiline = false, numeric = false) {
    return <View style={s.group}>
      <Text style={s.text}>{label}</Text>
      <TextInput value={fields[key]} accessibilityLabel={label} editable={!busy} multiline={multiline}
        keyboardType={numeric ? 'number-pad' : 'default'} style={s.input} onChangeText={value => change(key, value)} />
    </View>;
  }
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <Button label="Back to venue events" disabled={busy} onPress={back} />
    <Text accessibilityRole="header" style={s.title}>{existing ? 'Edit event' : 'Create event'}</Text>
    <Text style={s.text}>{profile.name}</Text>
    {existing && <Text style={s.meta}>{existing.editor.isPublic ? 'Public event' : 'Private event'}</Text>}
    {existing?.editor.isPublic && existing.editor.status === 'draft' && <>
      <Text style={s.meta}>Booking status · Draft</Text>
      <Button label="Mark active" disabled={busy || edited} onPress={() => void submit('activate')} />
    </>}
    {field('title', 'Event title')}
    <Schedule fields={fields} change={change} disabled={busy} />
    {field('attendee_capacity', 'Attendee capacity', false, true)}
    {field('needed_artist_count', 'Artist cap', false, true)}
    {field('artist_need_description', 'Artists needed', true)}
    {field('description', 'Event description', true)}
    <Text accessibilityRole="header" style={s.section}>Genres</Text>
    <View style={s.choices}>{genres.map(genre => {
      const checked = selected.includes(genre.id);
      return <Pressable key={genre.id} disabled={busy} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: busy }}
        style={pressableRow([s.button, checked && s.selected])} onPress={() => {
          setSelected(ids => checked ? ids.filter(id => id !== genre.id) : [...ids, genre.id]);
          setNotice('');
          setEdited(true);
        }}>
        <Text style={s.text}>{checked ? '✓ ' : ''}{genre.name}</Text>
      </Pressable>;
    })}</View>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {error && existing && <Button label="Reload saved draft" onPress={reload} disabled={busy} />}
    {notice ? <Text accessibilityLiveRegion="polite" style={s.text}>{notice}</Text> : null}
    <Button primary={!existing} disabled={busy} label={existing ? 'Save draft' : 'Create private draft'}
      onPress={() => void submit('save')} />
    {existing && <>
      <Text style={s.meta}>Publishing makes the event and its saved Event Studio changes public.</Text>
      <Button primary label="Publish event" disabled={busy} onPress={() => void submit('publish')} />
    </>}
  </ScrollView>;
}
