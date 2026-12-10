import { ExternalLink, MapPin, Mic2, Radio, Timer } from 'lucide-react-native';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import type { StudioTab } from '../../../src/lib/studio/model';
import { spacing, pillRadius, cardRadius, typeSizes } from '../lib/theme';
import { Button as StandardButton, s as standard } from './controls';
import type { ArtistPresentation } from '../../../src/lib/studio/artist-presentation';
import { SchedulePicker } from './SchedulePicker';

type Page = PublicPageData;
type OpenLink = (url: string) => void;
type SectionsProps = {
  page: Page; tab: StudioTab; base: string; open: OpenLink; openArtist?: (slug: string) => void;
  showDates: () => void; inquire?: (date?: string) => void;
};

type Palette = ArtistPresentation['palette'];
type Fonts = { body: string; heading: string; headingUppercase: boolean };
const ArtistTheme = createContext<{ palette: Palette; fonts: Fonts } | null>(null);
export function SectionTheme({ palette, fonts, children }: { palette: Palette; fonts: Fonts; children: ReactNode }) {
  return <ArtistTheme.Provider value={{ palette, fonts }}>{children}</ArtistTheme.Provider>;
}
function useStyles() {
  const theme = useContext(ArtistTheme);
  if (!theme) return standard;
  const { palette: p, fonts } = theme;
  return { ...standard, text: [standard.text, { color: p.text, fontFamily: fonts.body }],
    section: [standard.section, { color: p.text, fontFamily: fonts.heading }],
    row: [standard.row, { borderBottomColor: p.text + '38' }],
    meta: [standard.meta, { color: p.textMuted, fontFamily: fonts.body }] };
}
function Button(props: { label: string; onPress: () => void }) {
  const theme = useContext(ArtistTheme);
  if (!theme) return <StandardButton {...props} />;
  const p = theme.palette;
  return <Pressable accessibilityRole="button" onPress={props.onPress}
    style={({ pressed }) => [standard.button, { borderColor: p.text, backgroundColor: pressed ? p.surfaceAlt : p.surface }]}>
    <Text style={[standard.buttonText, { color: p.text }]}>{props.label}</Text>
  </Pressable>;
}
export function PublicPhoto({ source, alt, base, portrait = false }: { source: string; alt?: string; base: string; portrait?: boolean }) {
  const uri = new URL(source, base).href;
  return <Image source={{ uri }} recyclingKey={uri} accessible={!!alt} accessibilityLabel={alt}
    contentFit="cover" style={portrait ? { width: spacing['space-12'], aspectRatio: 1, borderRadius: pillRadius } : { width: '100%', aspectRatio: 2.1, maxHeight: spacing['space-12'] * 7 }} />;
}

function Links({ items, open }: { items: Page['links']; open: OpenLink }) {
  const s = useStyles();
  return items.length > 0 ? <View style={s.choices}>{items.map(link =>
    <Button key={link.label + link.url} label={link.label} onPress={() => open(link.url)} />)}</View> : null;
}

export function PublicBlock({ block, base, open, inquire }: Pick<SectionsProps, 'base' | 'open' | 'inquire'> & { block: Page['blocks'][number] }) {
  const s = useStyles();
  const c = block.content;
  if ('images' in c && !c.images.length) return null;
  if ('imageUrl' in c && c.heading === 'Custom section' && !(c.eyebrow || c.body || c.imageUrl || c.buttonUrl)) return null;
  return <View style={s.row}>
    {'eyebrow' in c && !!c.eyebrow && <Text style={s.meta}>{c.eyebrow}</Text>}
    {'heading' in c && !!c.heading && <Text style={s.section}>{c.heading}</Text>}
    {'quote' in c && <>
      <Text style={s.section}>{c.quote}</Text>
      <Text style={s.meta}>{[c.attribution, c.source].filter(Boolean).join(' · ')}</Text>
    </>}
    {'imageUrl' in c && !!c.imageUrl && <PublicPhoto source={c.imageUrl} alt={c.imageAlt} base={base} />}
    {'images' in c && c.images.map(img => <PublicPhoto key={img.id} source={img.url} alt={img.alt} base={base} />)}
    {'body' in c && !!c.body && <Text style={s.text}>{c.body}</Text>}
    {'url' in c && !!c.url && <Button label="Watch video" onPress={() => open(c.url)} />}
    {'caption' in c && !!c.caption && <Text style={s.meta}>{c.caption}</Text>}
    {'buttonUrl' in c && !!c.buttonUrl && <Button label={c.buttonLabel || 'Open link'} onPress={() => open(c.buttonUrl)} />}
    {block.blockType === 'booking_cta' && 'buttonLabel' in c && inquire &&
      <Button label={c.buttonLabel || 'Booking inquiry'} onPress={() => inquire()} />}
    {'label' in c && !!c.label && <Text style={s.meta}>{c.label}</Text>}
  </View>;
}

function VenueAvailability({ days, inquire }: { days: Page['calendar']; inquire?: SectionsProps['inquire'] }) {
  const s = useStyles();
  const [date, setDate] = useState(days[0]?.date);
  const [picking, setPicking] = useState(false);
  const day = days.find(cell => cell.date === date) ?? days[0];
  if (!day) return <Text style={s.meta}>No dates listed.</Text>;
  const status = { open: 'Open', partial: 'Partially filled', full: 'Full', unavailable: 'Unavailable' }[day.status];
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.section}>Booking calendar</Text>
    <Button label={day.date} onPress={() => setPicking(true)} />
    {picking && <SchedulePicker mode="date" label="Booking date" value={new Date(day.date + 'T12:00:00')}
      minimumDate={new Date(days[0].date + 'T00:00:00')} maximumDate={new Date(days[days.length - 1].date + 'T23:59:59')}
      onChange={setDate} close={() => setPicking(false)} />}
    <Text style={s.text}>{status}{day.billCap != null ? ' · ' + day.confirmedCount + '/' + day.billCap + ' filled' : ''}</Text>
    {!!day.genreFocus && <Text style={s.meta}>{day.genreFocus}</Text>}
    {inquire && (day.status === 'open' || day.status === 'partial') &&
      <Button label="Message venue about this date" onPress={() => inquire(day.date)} />}
  </View>;
}

export function PublicPageSections({ page, tab, base, open, openArtist, showDates, inquire }: SectionsProps) {
  const s = useStyles();
  const theme = useContext(ArtistTheme);
  const [lyricId, setLyricId] = useState<string | null>(null);
  const blocks = page.blocks.filter(block => tab === 'music' ? block.blockType === 'video' :
    tab === 'about' && !(page.tabs.includes('music') && block.blockType === 'video'));
  if (tab === 'availability') return <VenueAvailability days={page.calendar} inquire={inquire} />;
  if (tab === 'shows') return page.shows.length ? page.shows.map(show => <View key={show.id} style={s.row}>
    <Text style={s.section}>{show.venue}</Text>
    <Text style={s.text}>{[show.date, show.city, show.state].filter(Boolean).join(' · ')}</Text>
    {!!show.url && <Button label="Tickets" onPress={() => open(show.url)} />}
  </View>) : <Text style={s.meta}>No shows listed.</Text>;
  if (tab === 'lineup') return page.lineup.length ? page.lineup.map((artist, index) =>
    artist.slug && openArtist ? <Button key={artist.slug} label={artist.name} onPress={() => openArtist(artist.slug!)} /> :
      <Text key={index} style={s.text}>{artist.name}</Text>) : <Text style={s.meta}>No artists listed.</Text>;
  const today = new Date().toISOString().slice(0, 10);
  const nextShow = page.shows.find(show => show.date >= today);
  return <>
    {tab === 'home' && <>
      {!!page.description && <Text style={s.text}>{page.description}</Text>}
      {nextShow && <View style={s.group}><Text style={s.meta}>Next show</Text>
        <Button label={nextShow.date + ' · ' + nextShow.venue} onPress={showDates} /></View>}
      <Links items={page.links} open={open} />
    </>}
    {tab === 'music' && <>
      {page.songs.map((song, index) => <View key={index} style={[s.row, { flexDirection: 'row', gap: spacing['space-3'], alignItems: 'center' }]}>
        <Text style={s.meta}>{index + 1}</Text><Text style={[s.section, { flex: 1 }]}>{song.title}</Text>
        {song.links.map(link => <Pressable key={link.url} accessibilityRole="link" accessibilityLabel={'Open ' + song.title + ' on ' + link.label}
          onPress={() => open(link.url)} style={{ padding: spacing['space-2'] }}><ExternalLink color={theme?.palette.text} size={18} /></Pressable>)}
      </View>)}
      <Links items={page.music.map(link => ({ ...link, label: 'Open on ' + link.label }))} open={open} />
    </>}
    {tab === 'about' && <>
      {!!page.description && <Text style={[s.text, theme && (page.description.length <= 48
        ? { color: theme.palette.accent, fontFamily: theme.fonts.heading, fontSize: 52,
          textTransform: theme.fonts.headingUppercase ? 'uppercase' : 'none' }
        : { color: theme.palette.text, fontFamily: theme.fonts.body, fontSize: typeSizes.heading })]}>{page.description}</Text>}
      {!!page.story && <Text style={[s.text, theme && { fontSize: typeSizes['body-lg'] }]}>{page.story}</Text>}
      {page.facts.map(fact => {
        const Icon = ({ 'Home base': MapPin, 'Touring range': Radio, 'Set length': Timer, Sound: Mic2 })[fact.label];
        return theme ? <View key={fact.label} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing['space-3'],
          padding: spacing['space-4'], borderRadius: cardRadius, backgroundColor: theme.palette.surface }}>
          {Icon && <View style={{ backgroundColor: theme.palette.surfaceAlt, padding: spacing['space-3'], borderRadius: pillRadius }}><Icon size={18} color={theme.palette.accent} /></View>}
          <View style={{ flex: 1 }}><Text style={[s.meta, { textTransform: 'uppercase', fontSize: typeSizes.eyebrow }]}>{fact.label}</Text>
            <Text style={[s.text, { fontSize: typeSizes['body-lg'] }]}>{fact.value}</Text></View>
        </View> : <View key={fact.label} style={s.row}>
          <Text style={s.meta}>{fact.label}</Text><Text style={s.text}>{fact.value}</Text></View>;
      })}
      {theme && !!page.members?.length && <><Text style={s.meta}>On stage</Text><View style={s.choices}>
        {page.members.map((member, index) => <View key={index} style={{ padding: spacing['space-3'], borderRadius: cardRadius,
          backgroundColor: theme.palette.surface }}><Text style={s.text}>{member}</Text></View>)}
      </View></>}
      {theme && page.links.length > 0 && <Text style={s.meta}>Find them online</Text>}
      <Links items={page.links} open={open} />
      {page.lyrics.map(lyric => <View key={lyric.id} style={s.group}>
        <Button label={lyric.title} onPress={() => setLyricId(lyricId === lyric.id ? null : lyric.id)} />
        {lyricId === lyric.id && <Text style={s.text}>{lyric.body}</Text>}
      </View>)}
    </>}
    {blocks.map(block => <PublicBlock key={block.id} {...{ block, base, open, inquire }} />)}
  </>;
}
