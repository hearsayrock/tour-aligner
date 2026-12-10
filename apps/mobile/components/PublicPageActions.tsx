import { Platform, Share, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { publicPageUrl } from '../lib/public-page-url';
import type { Directory } from '../../../src/lib/mobile-discovery';
import { useProfileAction } from '../lib/use-resource';
import { Button, s } from './controls';

export function PublicPageActions({ directory, slug, onDenied }: { directory: Directory; slug: string; onDenied: () => void }) {
  const router = useRouter();
  return <>
    <Button label="Open public page" onPress={() => router.push({
      pathname: '/[directory]/[slug]', params: { directory: directory === 'artists' ? 'bands' : directory, slug },
    })} />
    <SharePageLink {...{ directory, slug, onDenied }} />
  </>;
}

export async function sharePublicUrl(url: string) {
  await Share.share(Platform.OS === 'ios' ? { url } : { message: url });
}

export function SharePageLink({ directory, slug, onDenied }: { directory: Directory; slug: string; onDenied: () => void }) {
  const action = useProfileAction(onDenied);
  return <>
    <Button label="Share link" disabled={action.busy} onPress={() => void action.run(async () => {
      const url = publicPageUrl(directory, slug);
      await sharePublicUrl(url);
    })} />
    {action.error ? <Text accessibilityRole="alert" style={s.error}>{action.error}</Text> : null}
  </>;
}
