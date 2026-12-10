import type { StudioPagePresentation } from './studio/presentation'
import type { ArtistPresentation } from './studio/artist-presentation'
import type { StudioDoc, StudioTab } from './studio/model'
import type { ProfilePageBlockDraft } from './studio/block-types'
import type { VenueCalendarCell } from './venue-calendar'

type Link = { label: string; url: string }
export type PublicPageData = {
  studio?: StudioPagePresentation
  claimedVenue?: boolean
  acceptingApplications?: boolean
  cancelled?: boolean
  artist?: ArtistPresentation
  members?: string[]
  id: string; name: string; subtitle: string; tagline: string; genres: string[]
  cover: string; avatar: string; background: string; ink: string; accent: string; tabs: StudioTab[]
  description: string; story: string; facts: { label: string; value: string }[]
  links: Link[]; music: Link[]; songs: { title: string; links: Link[] }[]
  blocks: ProfilePageBlockDraft[]; lyrics: { id: string; title: string; body: string }[]
  shows: StudioDoc['shows']; lineup: { name: string; slug: string | null }[]
  calendar: Pick<VenueCalendarCell, 'date' | 'status' | 'billCap' | 'confirmedCount' | 'genreFocus' | 'showType'>[]
  canContact: boolean; following?: boolean; canApply: boolean; membership?: string; backstage: boolean
}
