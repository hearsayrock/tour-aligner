import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const bundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER;
  if (!bundleIdentifier) return config;
  const website = process.env.EXPO_PUBLIC_WEBSITE_URL || process.env.EXPO_PUBLIC_MOBILE_API_URL;
  const origin = website ? new URL(website) : null;
  return {
    ...config,
    ios: {
      ...config.ios, bundleIdentifier,
      ...(origin?.protocol === 'https:' && { associatedDomains: ['applinks:' + origin.hostname] }),
    },
  };
}
