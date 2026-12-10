import type { Event } from '../types/database'

export type Directory = 'artists' | 'venues' | 'events'
export type DirectoryEntry = {
  id: string
  name: string
  subtitle: string
  slug: string
  following?: boolean
  canContact?: boolean
}
export type DirectoryPage = {
  entries: DirectoryEntry[]
  genres: { id: string; name: string }[]
  page: number
  totalPages: number
}
export type ShowOverview = {
  id: string
  title: string
  venueName: string
  location: string
  date: string
  startTime: string
  description: string
  capacity: number
  genres: string[]
  artistNeed: string | null
  lineup: string[] | null
  status: Event['status']
  membership: string | null
  backstage: 'room' | 'invitation' | null
  canApply: boolean
  publicSlug: string | null
}
