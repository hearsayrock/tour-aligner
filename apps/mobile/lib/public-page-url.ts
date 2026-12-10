import type { Directory } from '../../../src/lib/mobile-discovery';
import { apiOrigin } from './api';
import { publicPagePath } from './public-page';

export function publicPageUrl(directory: Directory, slug: string) {
  const configured = process.env.EXPO_PUBLIC_WEBSITE_URL;
  const origin = new URL(configured || apiOrigin());
  if (configured && (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash))
    throw new Error('Check the public website address.');
  return new URL(publicPagePath(directory, slug), origin.origin).href;
}
