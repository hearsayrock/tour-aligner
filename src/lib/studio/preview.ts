// The artist page shown inside a phone frame: what the parent sends it, and how they greet each other.
import type { Changes, StudioDoc } from './model'
import type { ListedShow } from '@/components/studio/ArtistShows'

export type SetupPreviewData = {
  name: string
  changes: Changes
  /** The editor sends its whole page; setup only has the answers so far. */
  page?: {
    doc: StudioDoc
    genres: { id: string; name: string }[]
    href: string
    dates?: ListedShow[]
    location?: string
  }
}
export const PREVIEW_READY = 'setup-preview-ready'
export const PREVIEW_DATA = 'setup-preview-data'
