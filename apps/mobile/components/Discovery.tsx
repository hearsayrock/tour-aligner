import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { FormChoices, FormScrollView, FormTextInput } from './FormScrollView';
import type { Directory, DirectoryPage } from '../../../src/lib/mobile-discovery';
import { api, type Profile } from '../lib/api';
import { useResource } from '../lib/use-resource';
import { Button, pressableRow, RefreshButton, s } from './controls';
import { useFocusEffect, useRouter } from 'expo-router';
import { Show } from './Show';

type Props = { userId: string; profile: Profile; back: () => void; onDenied: () => void };
const names = { artists: 'Artists', venues: 'Venues', events: 'Events' };
const views = { all: 'All artists', similar: 'Similar genres', following: 'Following', followers: 'Followers' };
const types = { solo: 'Solo artist', band: 'Full band', duo: 'Duo', dj: 'DJ' };
const ranges = { local: 'Local', regional: 'Regional', national: 'National', international: 'International' };
const ages = { all_ages: 'All ages', '18_plus': '18+', '21_plus': '21+' };
const capacities = { small: 'Under 150', medium: '150 to 400', large: 'Over 400' };

function Choices({ label, options, value, onChange }: {
  label: string; options: Record<string, string>; value: string; onChange: (key: string) => void;
}) {
  return <View style={s.group}>
    <Text style={s.text}>{label}</Text>
    <View style={s.choices}>{Object.entries(options).map(([key, title]) =>
      <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: value === key }}
        style={pressableRow([s.button, value === key && s.selected])} onPress={() => onChange(key)}>
        <Text style={s.buttonText}>{title}</Text>
      </Pressable>)}</View>
  </View>;
}

export function Discovery(props: Props) {
  const [directory, setDirectory] = useState<Directory>('artists');
  return <DirectoryList key={directory} {...props} directory={directory} switchDirectory={setDirectory} />;
}

function DirectoryList({ userId, profile, back, onDenied, directory, switchDirectory }: Props & {
  directory: Directory; switchDirectory: (kind: Directory) => void;
}) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const openedProfile = useRef(false);
  const [show, setShow] = useState<string | null>(null);
  const profilePath = `discovery?kind=${profile.kind}&profileId=${profile.id}`;
  const path = profilePath + '&' + new URLSearchParams({ ...filters, directory, page: String(page) }).toString();
  const load = useCallback(async () => ({ ...await api<DirectoryPage>(userId, path), path }), [userId, path]);
  const { data: loaded, refresh, error } = useResource(load, onDenied);
  useFocusEffect(useCallback(() => {
    if (openedProfile.current) {
      openedProfile.current = false;
      void refresh();
    }
  }, [refresh]));
  const data = loaded?.path === path ? loaded : null;
  function filter(key: string, value: string) {
    setFilters(old => ({ ...old, [key]: value }));
    setPage(1);
  }
  const options = (key: string, title: string, all: string, choices: Record<string, string>) =>
    <Choices label={title} options={{ '': all, ...choices }} value={filters[key] ?? ''} onChange={v => filter(key, v)} />;
  if (show) return <Show key={show} eventId={show} {...{ userId, profile, onDenied }} back={() => setShow(null)} />;
  return <FormScrollView contentContainerStyle={s.content}>
    <Button label="Back to Dashboard" onPress={back} />
    <Text accessibilityRole="header" style={s.title}>Discover</Text>
    <Text style={s.meta}>{profile.name}</Text>
    <Choices label="Browse" options={names} value={directory} onChange={key => switchDirectory(key as Directory)} />
    <FormTextInput style={s.input} accessibilityLabel={'Search ' + directory} placeholder={'Search ' + directory} value={query}
      onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => filter('q', query.trim())} />
    <View style={s.choices}>
      <Button primary label="Search" onPress={() => filter('q', query.trim())} />
      <Button label={expanded ? 'Hide filters' : 'Filters'} onPress={() => setExpanded(!expanded)} />
    </View>
    {expanded && <FormChoices style={s.group}>
      {directory === 'artists' && profile.kind === 'band' &&
        <Choices label="Artist directory" options={views} value={filters.tab || 'all'} onChange={v => filter('tab', v)} />}
      {options('genre', 'Genre', 'All genres', Object.fromEntries((loaded?.genres ?? []).map(g => [g.id, g.name])))}
      {directory === 'artists' && <>
        {options('artistType', 'Artist type', 'Any artist type', types)}
        {options('radius', 'Touring range', 'Any touring range', ranges)}
      </>}
      {directory === 'venues' && <>
        <Text style={s.text}>Location</Text>
        <FormTextInput accessibilityLabel="Location" placeholder="City or state" style={s.input} value={filters.location || ''}
          onChangeText={v => filter('location', v)} />
        {options('capacity', 'Capacity', 'Any capacity', capacities)}
        {options('age', 'Age requirement', 'Any age requirement', ages)}
      </>}
      <Button label="Clear filters" onPress={() => { setFilters({}); setQuery(''); setPage(1); }} />
    </FormChoices>}
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    {!data && !error && <Text style={s.meta}>Loading {directory}…</Text>}
    {data?.entries.length === 0 && <Text style={s.meta}>No {directory} found.</Text>}
    {data?.entries.map(entry => <Pressable key={entry.id} accessibilityRole="button" style={pressableRow(s.row)}
      onPress={() => {
        if (directory === 'events') return setShow(entry.id);
        openedProfile.current = true;
        router.push({ pathname: '/[directory]/[slug]', params: { directory: directory === 'artists' ? 'bands' : 'venues', slug: entry.slug } });
      }}>
      <Text style={s.section}>{entry.name}</Text>
      {!!entry.subtitle && <Text style={s.meta}>{entry.subtitle}</Text>}
      {entry.following && <Text style={s.meta}>Following</Text>}
    </Pressable>)}
    {data && data.totalPages > 1 && <View style={s.choices}>
      <Button label="Previous" disabled={data.page <= 1} onPress={() => setPage(data.page - 1)} />
      <Text style={s.meta}>Page {data.page} of {data.totalPages}</Text>
      <Button label="Next" disabled={data.page >= data.totalPages} onPress={() => setPage(data.page + 1)} />
    </View>}
    <RefreshButton label="Refresh results" refresh={refresh} />
  </FormScrollView>;
}
