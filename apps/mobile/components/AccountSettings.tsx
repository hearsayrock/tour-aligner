import { useCallback, useState } from 'react';
import { Image, Linking, Text, View } from 'react-native';
import { FormChoices, FormScrollView } from './FormScrollView';
import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import type { AccountDetails, AccountFields } from '../../../src/lib/mobile-account-settings';
import { api } from '../lib/api';
import { staging, stagingProjectHost } from '../lib/staging';
import { spacing, cardRadius } from '../lib/theme';
import { useProfileAction, useResource } from '../lib/use-resource';
import { Field, LinkProviders, Notice, PasswordForm, Toggle } from './AccountForms';
import { Button, RefreshButton, s } from './controls';

type Props = { userId: string; back: () => void; onDenied: () => void };
export function AccountSettings({ userId, back, onDenied }: Props) {
  const load = useCallback(() => api<AccountDetails>(userId, 'account'), [userId]);
  const { data, error, refresh } = useResource(load, onDenied);
  return <FormScrollView contentContainerStyle={s.content}>
    <Button label="Back" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Account</Text>
    <Notice message={error} />
    {error && <RefreshButton label="Try again" refresh={refresh} />}
    {!data && !error && <Text style={s.meta}>Loading your account…</Text>}
    {data && <SettingsForm {...{ userId, data, onDenied, refresh }} />}
  </FormScrollView>;
}

function SettingsForm({ userId, data, onDenied, refresh }: Omit<Props, 'back'> & { data: AccountDetails; refresh: () => Promise<boolean> }) {
  const [patch, setPatch] = useState<Partial<AccountFields>>({});
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [password, setPassword] = useState(false);
  const [status, setStatus] = useState('');
  const action = useProfileAction(onDenied);
  const fields = { ...data.fields, ...patch };
  const edit = (value: Partial<AccountFields>) => { setPatch(previous => ({ ...previous, ...value })); setStatus(''); };
  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.75, base64: true });
    if (!result.canceled) { setPhoto(result.assets[0]); setStatus(''); }
  }
  async function save() {
    const changes = { ...patch };
    if (photo) {
      if (!photo.base64) throw new Error('Could not read this photo. Choose it again.');
      const bytes = Uint8Array.from(atob(photo.base64), c => c.charCodeAt(0));
      const path = userId + '/avatar-' + randomUUID() + '.jpg';
      const bucket = staging!.storage.from('avatars');
      const { error } = await bucket.upload(path, bytes.buffer, { contentType: 'image/jpeg' });
      if (error) throw new Error('Photo upload failed. Your other changes were not saved.');
      // The mobile API validates stored avatars against the project's Storage origin.
      const avatarUrl = new URL(bucket.getPublicUrl(path).data.publicUrl);
      avatarUrl.hostname = stagingProjectHost;
      changes.avatar_url = avatarUrl.href;
      // Retrying the profile write can reuse the uploaded photo.
      setPatch(previous => ({ ...previous, avatar_url: changes.avatar_url })); setPhoto(null);
    }
    await api(userId, 'account', changes);
    if (await refresh()) { setPatch({}); setStatus('Saved'); }
  }
  const photoUri = photo?.uri || fields.avatar_url;
  return <><Text style={s.section}>Personal information</Text>
    {photoUri && <Image accessibilityLabel="Account photo" source={{ uri: photoUri }}
      style={{ width: spacing['space-10'] * 2, height: spacing['space-10'] * 2, borderRadius: cardRadius }} />}
    <View style={s.choices}><Button disabled={action.busy} label={photoUri ? 'Change photo' : 'Upload photo'} onPress={() => void action.run(pickPhoto)} />
      {photoUri && <Button disabled={action.busy} label="Remove photo" onPress={() => { setPhoto(null); edit({ avatar_url: null }); }} />}</View>
    <Text style={s.text}>Email</Text><Text selectable style={s.meta}>{data.email}</Text>
    <Button label="Contact support to change email" onPress={() => void action.run(() => Linking.openURL('mailto:nate@touraligner.com'))} />
    {([['full_name', 'Full name'], ['phone', 'Phone (optional)'], ['location_city', 'City'], ['location_state', 'State']] as const).map(([key, label]) =>
      <Field key={key} label={label} value={fields[key] ?? ''} maxLength={key === 'location_state' ? 2 : 500} editable={!action.busy}
        keyboardType={key === 'phone' ? 'phone-pad' : 'default'} onChangeText={value => edit({ [key]: value })} />)}
    <Text style={s.text}>How do you use TourAligner?</Text>
    <View style={s.choices}>{(['artist', 'venue', 'both'] as const).map(role =>
      <Button key={role} label={{ artist: 'Artist', venue: 'Venue', both: 'Both' }[role]} primary={fields.primary_role === role}
        disabled={action.busy || (!data.fullWorkspace && role !== 'artist')} onPress={() => edit({ primary_role: role })} />)}</View>
    <Text style={s.text}>Preferred contact method</Text><View style={s.choices}>{(['email', 'phone'] as const).map(method =>
      <Button key={method} label={method === 'email' ? 'Email' : 'Phone'} primary={fields.preferred_contact === method} disabled={action.busy}
        onPress={() => edit({ preferred_contact: method })} />)}</View>
    <Text style={s.section}>Notifications</Text>
    {([['notif_new_inquiry', 'New contact request'], ['notif_inquiry_response', 'Chat activity'], ['notif_marketing', 'Marketing & updates']] as const).map(([key, label]) =>
      <Toggle key={key} label={label} value={fields[key]} disabled={action.busy} change={value => edit({ [key]: value })} />)}
    <Notice message={action.error} />
    {status && <Text accessibilityLiveRegion="polite" style={s.meta}>{status}</Text>}
    <Button primary label="Save changes" disabled={action.busy || (!Object.keys(patch).length && !photo)} onPress={() => void action.run(save)} />
    {process.env.EXPO_PUBLIC_MANUAL_LINKING_ENABLED === 'true' && <LinkProviders key={userId} owner={userId} />}
    {password ? <FormChoices style={s.group}>
      <PasswordForm userId={userId} done={() => { setPassword(false); setStatus('Password updated.'); }} /></FormChoices> :
      <Button label="Change password" onPress={() => setPassword(true)} />}
  </>;
}
