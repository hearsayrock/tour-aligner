import type { ProfilePageBlock } from '../../types/database'

export type ProfilePageBlockType = ProfilePageBlock['block_type']
export type ProfilePageBlockSectionId = `block:${string}`

export type CustomBlockContent = {
  eyebrow: string
  heading: string
  body: string
  imageUrl: string
  imageAlt: string
  buttonLabel: string
  buttonUrl: string
}

export type GalleryBlockContent = {
  heading: string
  images: { id: string; url: string; alt: string }[]
}

export type VideoBlockContent = { heading: string; url: string; caption: string }
export type QuoteBlockContent = { quote: string; attribution: string; source: string }
export type BookingCtaBlockContent = { heading: string; body: string; buttonLabel: string }
export type DividerBlockContent = { label: string }

export type ProfilePageBlockContent =
  | CustomBlockContent
  | GalleryBlockContent
  | VideoBlockContent
  | QuoteBlockContent
  | BookingCtaBlockContent
  | DividerBlockContent

export type ProfilePageBlockSettings = {
  variant: string
  alignment: 'left' | 'center'
  imagePosition: 'left' | 'right'
  placement?: { order: number; span: 4 | 6 | 8 | 12; visible: boolean }
}

export type ProfilePageBlockDraft = {
  id: string
  blockType: ProfilePageBlockType
  schemaVersion: 1
  content: ProfilePageBlockContent
  settings: ProfilePageBlockSettings
}
