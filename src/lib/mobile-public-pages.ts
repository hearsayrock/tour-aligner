import { studioPagePresentation } from './studio/presentation'
import { artistPresentation } from './studio/artist-presentation'
import type { PublicPageData } from './public-page-data'
import { parseProfilePageBlock } from '@/components/profile-page/blocks/profile-page-blocks'
import { loadArtistFollowState } from './artist-network-data'
import { eventIsAvailable, getEventProfileAccess, MEMBERSHIP_STATUS_LABELS } from './events'
import { MobileError, type mobileDatabase, type selectedContext } from './mobile-api'
import { contactOptions } from './mobile-contact'
import { artistTypes, initialDocument, labels, musicServices, socialServices, urlValue, type StudioDoc } from './studio/model'
import { getPreset, HERO_SAMPLES } from './studio/presets'
import { artistMusic, listeningLinks } from './studio/songs'
import { buildVenueDateGenreFocusMap } from './venue-booking-date'
import { buildVenueCalendarMonths, getVenueCalendarRange } from './venue-calendar'
import type { Directory } from './mobile-discovery'

type DB = ReturnType<typeof mobileDatabase>
type Viewer = Awaited<ReturnType<typeof selectedContext>> | null
function publicHeader(id: string, name: string, subtitle: string, genres: string[], doc: StudioDoc): PublicPageData {
  const { heroArt, theme } = getPreset(doc.look.preset)
  const cover = doc.look.cover || heroArt
  const sample = HERO_SAMPLES.find(({ src }) => src === cover)
  return { id, name, subtitle, tagline: doc.fields.tagline ?? '', genres,
    cover: sample ? `/api/mobile/v1/studio-art/${sample.id}.webp` : cover, avatar: doc.look.avatar,
    background: theme.background, ink: theme.text, accent: doc.look.accent || theme.accent, tabs: doc.look.tabs,
    description: doc.look.tabs.includes('about') ? doc.fields.description : '',
    story: '', facts: [], links: doc.look.tabs.includes('about') ? links(doc, socialServices) : [], music: [], songs: [], blocks: [], lyrics: [], shows: [],
    lineup: [], calendar: [], canContact: false, canApply: false, backstage: false }
}
function links(doc: StudioDoc, services: Record<string, string>) {
  return Object.entries(services).flatMap(([key, label]) => {
    const url = urlValue(doc.fields[key])
    return url ? [{ label, url }] : []
  })
}
function facts(doc: StudioDoc, keys: string[]) {
  return keys.flatMap(key => doc.fields[key] ? [{ label: labels[key], value: doc.fields[key].replaceAll('_', ' ') }] : [])
}
function one<T>(value: T | T[] | null) {
  return Array.isArray(value) ? value[0] : value
}
async function publishedBlocks(db: DB, key: 'venue_id' | 'band_id', id: string) {
  const { data, error } = await db.from('profile_page_blocks').select('*').eq(key, id).order('created_at')
  if (error) throw error
  return data.flatMap(row => {
    const block = parseProfilePageBlock(row)
    return block && block.settings.placement?.visible !== false ? [block] : []
  })
}
async function connections(page: PublicPageData, viewer: Viewer, kind: 'band' | 'venue', slug: string, eligible: boolean) {
  if (!viewer || !eligible) return
  const { identity, supabase } = viewer
  const [contacts, follows] = await Promise.all([
    contactOptions(viewer, kind, [{ id: page.id, name: page.name, subtitle: page.subtitle, slug, canContact: true }]),
    kind === 'band' && identity.kind === 'band' ? loadArtistFollowState(supabase, identity.id, [page.id]) : null,
  ])
  page.canContact = !!contacts[0]?.canContact
  if (follows?.available) page.following = follows.following.has(page.id)
}

async function artistPage(db: DB, slug: string, viewer: Viewer) {
  const { data: band, error } = await db.from('bands').select(`
    id,name,tagline,artist_type,location_city,location_state,description,touring_radius,set_length_min,members,
    website_url,instagram_url,facebook_url,twitter_url,tiktok_url,featured_track_url,spotify_url,apple_music_url,
    youtube_url,soundcloud_url,bandcamp_url,profile_photo_url,cover_photo_url,profile_theme,band_genres(genres(name))
  `)
    .eq('slug', slug).eq('page_published', true).eq('is_active', true).maybeSingle()
  if (error) throw error
  if (!band) throw new MobileError(404, 'This artist is unavailable.')
  const doc = initialDocument('artist', band, { blocks: await publishedBlocks(db, 'band_id', band.id) })
  const page = publicHeader(band.id, band.name, [artistTypes[band.artist_type ?? 'band'], band.location_city, band.location_state].filter(Boolean).join(' · '),
    band.band_genres.flatMap(row => one(row.genres)?.name ?? []).sort((a, b) => a.localeCompare(b)), doc)
  page.avatar = '' // Artist photos are used in listings. The artist page uses cover art.
  page.artist = artistPresentation(doc, page.name, [band.location_city, band.location_state].filter(Boolean).join(', '), page.genres)
  const shows = page.tabs.includes('shows')
  const about = page.tabs.includes('about')
  const music = page.tabs.includes('music')
  const [booked, manual, lyrics] = await Promise.all([
    shows && db.from('bookings').select('id,show_date,event_id,venues(name,location_city,location_state),events(is_public,lineup_published,status)')
      .eq('band_id', band.id).in('status', ['confirmed', 'cancellation_requested']).order('show_date'),
    shows && db.from('band_show_dates').select('id,show_date,venue_name,city,state,ticket_url').eq('band_id', band.id).order('show_date'),
    about && db.from('band_lyrics').select('id,title,body').eq('band_id', band.id).order('sort_order').order('created_at'),
  ])
  for (const result of [booked, manual, lyrics]) if (result && result.error) throw result.error
  page.shows = [
    ...(manual && manual.data || []).map(s => ({ id: s.id, date: s.show_date, city: s.city, state: s.state, venue: s.venue_name, url: urlValue(s.ticket_url) })),
    ...(booked && booked.data || []).flatMap(s => {
      const event = one(s.events), venue = one(s.venues)
      if (s.event_id && !(event?.is_public && event.lineup_published && ['draft','active','completed'].includes(event.status))) return []
      return [{ id: s.id, date: s.show_date, venue: venue?.name ?? 'TBA', city: venue?.location_city ?? '', state: venue?.location_state ?? '', url: '' }]
    }),
  ].sort((a,b) => a.date.localeCompare(b.date))
  page.blocks = doc.blocks.filter(b => b.blockType === 'video' ? music : about)
  if (about) {
    page.story = doc.look.story ?? ''
    page.lyrics = lyrics && lyrics.data || []
    const radius = doc.fields.touring_radius
    page.facts = [
      { label: 'Home base', value: [band.location_city, band.location_state].filter(Boolean).join(', ') },
      { label: labels.touring_radius, value: radius && radius[0].toUpperCase() + radius.slice(1) },
      { label: 'Set length', value: band.set_length_min ? band.set_length_min + ' minutes' : '' },
      { label: 'Sound', value: page.genres.join(', ') },
    ].filter(fact => fact.value)
    page.members = band.members ?? []
  }
  if (music) {
    page.music = links(doc, musicServices)
    page.songs = artistMusic(doc).songs.map(song => ({ title: song.title, links: listeningLinks(song) }))
    if (!page.music.length && !page.songs.length && !page.blocks.some(b => b.blockType === 'video'))
      page.tabs = page.tabs.filter(tab => tab !== 'music')
  }
  await connections(page, viewer, 'band', slug, viewer?.identity.kind !== 'band' || viewer.identity.id !== band.id)
  return page
}

async function venuePage(db: DB, slug: string, viewer: Viewer) {
  const { data: venue, error } = await db.from('venues').select(`
    id,name,claimed_by_user_id,location_city,location_state,location_address,location_zip,description,capacity,
    default_bill_cap,age_requirement,booking_email,phone,website_url,instagram_url,profile_photo_url,
    cover_photo_url,profile_theme,venue_genres(genres(name))
  `)
    .eq('slug', slug).eq('is_active', true).eq('is_unlisted', false).maybeSingle()
  if (error) throw error
  if (!venue) throw new MobileError(404, 'This venue is unavailable.')
  const doc = initialDocument('venue', venue, { blocks: await publishedBlocks(db, 'venue_id', venue.id) })
  const page = publicHeader(venue.id, venue.name, ['Venue',venue.location_city,venue.location_state].filter(Boolean).join(' · '),
    venue.venue_genres.flatMap(row => one(row.genres)?.name ?? []).sort((a, b) => a.localeCompare(b)), doc)
  page.studio = studioPagePresentation('venue', doc, page.name, [venue.location_city, venue.location_state].filter(Boolean).join(', '))
  page.claimedVenue = !!venue.claimed_by_user_id
  if (page.tabs.includes('about')) {
    page.blocks = doc.blocks
    page.facts = facts(doc, ['location_address','location_zip','capacity','age_requirement','default_bill_cap','booking_email','phone'])
  }
  if (page.tabs.includes('availability')) {
    const range = getVenueCalendarRange(new Date().toISOString().slice(0, 10))
    const [dates, booked] = await Promise.all([
      db.from('venue_booking_dates').select('id,show_date,bill_cap,is_closed_to_more_bands,is_unavailable,show_type,genre_focus')
        .eq('venue_id', venue.id).gte('show_date', range.rangeStart).lte('show_date', range.rangeEnd),
      db.from('bookings').select('venue_booking_date_id,status,bands:band_id(band_genres(genres(name)))').eq('venue_id', venue.id)
        .in('status', ['confirmed','cancellation_requested']),
    ])
    if (dates.error) throw dates.error
    if (booked.error) throw booked.error
    const months = buildVenueCalendarMonths({ todayIso: range.todayIso, bookingDates: dates.data, bookings: booked.data,
      defaultBillCap: venue.default_bill_cap, automatedGenreFocusByBookingDateId: Object.fromEntries(buildVenueDateGenreFocusMap(booked.data)) })
    page.calendar = months.flatMap(m => m.cells.filter(c => c.inCurrentMonth && c.date >= range.todayIso)
      .map(({ date, status, confirmedCount, billCap, genreFocus, showType }) => ({ date, status, confirmedCount, billCap, genreFocus, showType })))
  }
  await connections(page, viewer, 'venue', slug, !!venue.claimed_by_user_id && venue.claimed_by_user_id !== viewer?.userId)
  return page
}

async function eventPage(db: DB, slug: string, viewer: Viewer) {
  const { data: event, error } = await db.from('events').select(`
    id,venue_id,title,status,description,event_date,start_time,cover_photo_path,page_layout,attendee_capacity,
    is_public,is_accepting_artists,lineup_published,artist_need_description,needed_artist_count,
    venues(name,location_city,location_state),event_genres(genres(name))
  `)
    .eq('slug', slug).eq('is_public', true).maybeSingle()
  if (error) throw error
  if (!event) throw new MobileError(404, 'This event is unavailable.')
  const cover = event.cover_photo_path && await db.storage.from('event-covers').createSignedUrl(event.cover_photo_path, 900)
  const doc = initialDocument('event', { ...event, cover_photo_url: cover && cover.data?.signedUrl })
  const venue = one(event.venues)
  const page = publicHeader(event.id, event.title, [venue?.name, venue?.location_city, venue?.location_state].filter(Boolean).join(' · '),
    event.event_genres.flatMap(row => one(row.genres)?.name ?? []).sort((a, b) => a.localeCompare(b)), doc)
  const location = [venue?.location_city, venue?.location_state].filter(Boolean).join(', ')
  page.studio = studioPagePresentation('event', doc, page.name, [venue?.name, location].filter(Boolean).join(' · '))
  page.acceptingApplications = eventIsAvailable(event)
  page.cancelled = event.status === 'cancelled'
  page.tagline = event.event_date + ' · ' + event.start_time.slice(0,5)
  if (page.tabs.includes('about')) {
    page.facts = facts(doc, eventIsAvailable(event)
      ? ['event_date', 'start_time', 'attendee_capacity', 'artist_need_description', 'needed_artist_count'] : ['event_date', 'start_time', 'attendee_capacity'])
  }
  if (event.lineup_published && page.tabs.includes('lineup')) {
    const result = await db.rpc('get_public_event_lineup', { p_event_id: event.id })
    if (result.error) throw result.error
    const ids = result.data.map(a => a.band_id)
    const bands = ids.length && await db.from('bands').select('id').in('id', ids).eq('is_active',true).eq('page_published',true)
    if (bands && bands.error) throw bands.error
    const published = new Set((bands && bands.data || []).map(b => b.id))
    page.lineup = result.data.map(a => ({ name: a.artist_name, slug: published.has(a.band_id) ? a.artist_slug : null }))
  } else page.tabs = page.tabs.filter(t => t !== 'lineup')
  if (viewer) {
    const { identity, supabase } = viewer
    const member = identity.kind === 'band' && await supabase.from('event_artist_memberships').select('band_id,status')
      .eq('band_id',identity.id).eq('event_id',event.id).maybeSingle()
    if (member && member.error) throw member.error
    const access = getEventProfileAccess(identity, event.venue_id, member && member.data ? [member.data] : [])
    if (access.viewerMembership) page.membership = MEMBERSHIP_STATUS_LABELS[access.viewerMembership.status]
    page.backstage = access.canViewBackstage || access.viewerMembership?.status === 'invited'
    page.canApply = identity.kind === 'band' && !access.viewerMembership && eventIsAvailable(event)
  }
  return page
}

export function loadPublicPage(db: DB, directory: Directory, slug: string, viewer: Viewer) {
  if (directory === 'artists') return artistPage(db, slug, viewer)
  if (directory === 'venues') return venuePage(db, slug, viewer)
  return eventPage(db, slug, viewer)
}
