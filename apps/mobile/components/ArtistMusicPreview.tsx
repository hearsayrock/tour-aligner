import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import { WebView } from 'react-native-webview';
import { Pause, Play } from 'lucide-react-native';
import { appleArtist, loadAppleSongs, type AppleSong } from '../../../src/lib/studio/apple';
import { spotifyEmbed } from '../../../src/lib/studio/model';
import type { PublicPageData } from '../../../src/lib/public-page-data';
import type { ArtistPresentation } from '../../../src/lib/studio/artist-presentation';
import { cardRadius, spacing } from '../lib/theme';
import { s } from './controls';

function ApplePreviews({ songs, palette }: { songs: AppleSong[]; palette: ArtistPresentation['palette'] }) {
  const playlist = useAudioPlaylist({ sources: songs.map(song => song.preview) });
  const { playing, currentIndex } = useAudioPlaylistStatus(playlist);
  const play = (index: number) => { playlist.skipTo(index); playlist.play(); };
  return <View style={s.group}>
    <Pressable accessibilityRole="button" style={[s.button, { backgroundColor: palette.surface, borderColor: palette.text }]}
      onPress={() => playing ? playlist.pause() : play(0)}>
      <Text style={[s.buttonText, { color: palette.text }]}>{playing ? 'Pause' : 'Play all'}</Text>
    </Pressable>
    {songs.map((song, index) => <Pressable key={song.id} accessibilityRole="button" accessibilityLabel={'Play preview of ' + song.title}
      onPress={() => playing && index === currentIndex ? playlist.pause() : play(index)}
      style={[s.row, { borderColor: palette.surfaceAlt, flexDirection: 'row', gap: spacing['space-3'], alignItems: 'center' }]}>
      {!!song.art && <Image source={{ uri: song.art }} style={{ width: spacing['space-12'], height: spacing['space-12'] }} />}
      <View style={{ flex: 1 }}><Text style={[s.text, { color: palette.text }]}>{song.title}</Text><Text style={[s.meta, { color: palette.textMuted }]}>{song.release}</Text></View>
      {playing && currentIndex === index ? <Pause size={16} color={palette.accent} /> : <Play size={16} color={palette.text} />}
    </Pressable>)}
  </View>;
}

export function ArtistMusicPreview({ page, artist, open }: { page: PublicPageData; artist: ArtistPresentation; open: (url: string) => void }) {
  const apple = page.music.find(link => link.label === 'Apple Music')?.url ?? '';
  const [result, setResult] = useState<{ link: string; songs: AppleSong[] } | null>(null);
  useEffect(() => {
    const target = appleArtist(apple);
    if (!target) return;
    let current = true;
    loadAppleSongs(target).then(songs => { if (current) setResult({ link: apple, songs }); })
      .catch(() => { if (current) setResult({ link: apple, songs: [] }); });
    return () => { current = false; };
  }, [apple]);
  if (appleArtist(apple) && result?.link !== apple) return <Text style={[s.meta, { color: artist.palette.textMuted }]}>Loading songs…</Text>;
  if (result?.link === apple && result.songs.length) return <ApplePreviews songs={result.songs} palette={artist.palette} />;
  const embed = spotifyEmbed(page.music.find(link => link.label === 'Spotify')?.url ?? '');
  if (!embed.includes('/embed/artist/')) return null;
  // Spotify owns the contents of its player. App navigation and profile actions stay native.
  return <View style={{ height: 352, borderRadius: cardRadius, overflow: 'hidden', backgroundColor: artist.palette.surface }}>
    <WebView source={{ uri: embed }} accessibilityLabel="Top songs on Spotify" originWhitelist={['*']}
      incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction scrollEnabled={false}
      onShouldStartLoadWithRequest={request => {
        if (!request.isTopFrame || request.url === 'about:blank' || request.url.split('?')[0] === embed.split('?')[0]) return true;
        if (request.navigationType === 'click' && request.url.startsWith('https://open.spotify.com/')) open(request.url);
        return false;
      }}
      onOpenWindow={event => { const url = event.nativeEvent.targetUrl; if (url.startsWith('https://open.spotify.com/')) open(url); }} />
  </View>;
}
