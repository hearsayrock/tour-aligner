import type { Directory } from '../../../src/lib/mobile-discovery';

export function publicPagePath(directory: Directory, slug: string) {
  if (!slug || slug === '.' || slug === '..') throw new Error('This page is unavailable.');
  return '/' + (directory === 'artists' ? 'bands' : directory) + '/' + encodeURIComponent(slug);
}
