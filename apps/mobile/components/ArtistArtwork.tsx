import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { StudioAppearance } from '../../../src/lib/studio/presentation';
import { placePhoto, readFrame } from '../../../src/lib/studio/frame';
import { colors } from '../lib/theme';

export function ArtistArtwork({ artist, uri, home }: { artist: StudioAppearance; uri: string; home: boolean }) {
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [photo, setPhoto] = useState({ width: 0, height: 0 });
  const { background, accent } = artist.palette;
  const frame = readFrame(artist.focus);
  const bounds = frame && space.width && space.height && photo.width && photo.height
    ? placePhoto(frame, photo, space) : null;
  const [left, top] = artist.focus.split(' ');
  const position: ImageContentPosition = artist.focus.includes('%') ? { left, top } :
    artist.focus === 'top' || artist.focus === 'bottom' ? artist.focus : 'center';
  const toned = artist.treatment !== 'natural';
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, {
    opacity: artist.opacity, overflow: 'hidden', isolation: 'isolate',
    backgroundColor: artist.treatment === 'tinted' ? accent : toned ? colors['ink-black'] : background,
  }]} onLayout={event => {
    const { width, height } = event.nativeEvent.layout;
    setSpace(old => old.width === width && old.height === height ? old : { width, height });
  }}>
    <View style={[StyleSheet.absoluteFill, toned && { mixBlendMode: 'luminosity' }]}>
      <Image source={{ uri }} recyclingKey={uri} contentFit={bounds ? 'fill' : 'cover'} contentPosition={position}
        style={bounds ? { ...bounds, position: 'absolute' } : StyleSheet.absoluteFill}
        onLoad={({ source }) => setPhoto({ width: source.width, height: source.height })} />
    </View>
    {home ? <LinearGradient style={StyleSheet.absoluteFill} locations={[0, 0.22, 0.32, 0.62, 0.76]}
      colors={[background + '99', background + '00', background + '00', background + 'EB', background]} /> :
      <View style={[StyleSheet.absoluteFill, { backgroundColor: background, opacity: 0.65 }]} />}
  </View>;
}
