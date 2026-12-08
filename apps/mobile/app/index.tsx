import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { checkStaging } from '../lib/staging';
import { colors, pillRadius, spacing, typeSizes } from '../lib/theme';

const messages = {
  checking: 'Checking the connection…',
  connected: 'Connected to staging.',
  failed: 'Could not reach staging. Check your connection and try again.',
};

export default function StagingScreen() {
  const [status, setStatus] = useState<keyof typeof messages>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 10000);

    checkStaging(controller.signal)
      .then(() => { if (active) setStatus('connected'); })
      .catch(() => { if (active) setStatus('failed'); })
      .finally(() => clearTimeout(timeout));

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function retry() {
    setStatus('checking');
    setAttempt(previous => previous + 1);
  }

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content}>
        <Image
          accessibilityLabel="TourAligner"
          accessible
          resizeMode="contain"
          source={require('../assets/wordmark.png')}
          style={styles.wordmark}
        />
        <Text accessibilityRole="header" style={styles.title}>Staging</Text>
        <View style={styles.status}>
          <View style={[styles.dot, styles[status]]} />
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            {messages[status]}
          </Text>
        </View>
        {status !== 'checking' && (
          <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
            <Text style={styles.buttonText}>{status === 'failed' ? 'Try again' : 'Check again'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    padding: spacing['space-6'],
  },
  wordmark: {
    height: spacing['space-10'],
    width: spacing['space-10'] * (250 / 69),
    marginBottom: spacing['space-8'],
  },
  title: {
    fontFamily: 'BarlowCondensed_800ExtraBold',
    fontSize: typeSizes['display-lg'],
    color: colors['ink-strong'],
    textTransform: 'uppercase',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['space-2'],
    marginVertical: spacing['space-4'],
  },
  dot: { width: spacing['space-2'], height: spacing['space-2'], borderRadius: pillRadius },
  checking: { backgroundColor: colors.muted },
  connected: { backgroundColor: colors.success },
  failed: { backgroundColor: colors.danger },
  body: {
    flexShrink: 1,
    fontFamily: 'Figtree_400Regular',
    fontSize: typeSizes['body-lg'],
    color: colors.ink,
  },
  button: {
    justifyContent: 'center',
    minHeight: spacing['space-12'],
    paddingHorizontal: spacing['space-6'],
    borderWidth: 1.5,
    borderColor: colors.edge,
    borderRadius: pillRadius,
    backgroundColor: colors.brand,
  },
  buttonText: {
    fontFamily: 'BarlowCondensed_800ExtraBold',
    fontSize: typeSizes['button-md'],
    textTransform: 'uppercase',
    color: colors['on-brand'],
  },
});
