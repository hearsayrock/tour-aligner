import { ImageResponse } from 'next/og'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { initialDocument } from '@/lib/studio/model'
import { getPreset } from '@/lib/studio/presets'
import { resolveFonts } from '@/lib/studio/fonts'
import { placePhoto, readFrame } from '@/lib/studio/frame'
import type { Event } from '@/types/database'

// The picture a link to an artist page shows when it is texted or posted.
const size = { width: 1200, height: 630 }

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}
const contrast = (a: string, b: string) =>
  (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

async function googleFont(family: string, weight: number) {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`
  ).then((r) => r.text())
  const url = css.match(/src: url\((.+?)\)/)?.[1]
  return url ? fetch(url).then((r) => r.arrayBuffer()) : null
}

// Only our own files and storage are fetched, never an address an artist typed in.
async function loadPhoto(src: string, origin: string, mono: boolean) {
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL!
  if (!(src.startsWith('/') && !src.startsWith('//')) && !src.startsWith(storage + '/')) return null
  const response = await fetch(new URL(src, origin))
  if (!response.ok) return null
  const image = sharp(Buffer.from(await response.arrayBuffer()))
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
  const { data, info } = await (mono ? image.grayscale() : image).jpeg().toBuffer({ resolveWithObject: true })
  return { src: 'data:image/jpeg;base64,' + data.toString('base64'), width: info.width, height: info.height }
}

async function loadNextShow(db: SupabaseClient, bandId: string) {
  const today = new Date().toISOString().slice(0, 10)
  const [{ data: manual }, { data: bookings }] = await Promise.all([
    db
      .from('band_show_dates')
      .select('show_date, venue_name, city')
      .eq('band_id', bandId)
      .gte('show_date', today)
      .order('show_date')
      .limit(1),
    db
      .from('bookings')
      .select('show_date, event_id, venues(name, location_city), events(is_public, lineup_published, status)')
      .eq('band_id', bandId)
      .in('status', ['confirmed', 'cancellation_requested'])
      .gte('show_date', today)
      .order('show_date'),
  ])

  // The same rule as the page: a show tied to an event only counts once its lineup is public.
  const booked = (bookings ?? []).flatMap((booking) => {
    const event = booking.events as unknown as Pick<Event, 'is_public' | 'lineup_published' | 'status'> | null
    if (
      booking.event_id &&
      !(event?.is_public && event.lineup_published && ['draft', 'active', 'completed'].includes(event.status))
    )
      return []
    const venue = booking.venues as unknown as { name: string; location_city: string } | null
    return [{ show_date: booking.show_date, venue_name: venue?.name ?? 'TBA', city: venue?.location_city ?? '' }]
  })
  return [...(manual ?? []), ...booked].sort((a, b) => a.show_date.localeCompare(b.show_date))[0]
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  // Signed out on purpose: only what any visitor can see goes into the picture.
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data: band } = await db
    .from('bands')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('page_published', true)
    .single()
  if (!band) return new Response(null, { status: 404 })

  const { look } = initialDocument('artist', band)
  const { theme, heroArt } = getPreset(look.preset)
  const accent = look.accent || theme.accent
  const font = resolveFonts(look.fonts).name
  const [show, photo, nameFont, labelFont] = await Promise.all([
    look.tabs.includes('shows') ? loadNextShow(db, band.id) : null,
    loadPhoto(look.cover || heroArt, new URL(request.url).origin, look.treatment === 'mono').catch(() => null),
    googleFont(font.label, font.weight).catch(() => null),
    googleFont('Barlow Condensed', 800).catch(() => null),
  ])

  const frame = readFrame(look.focus)
  // The photo sits above the show strip, so the strip never covers it.
  const space = { width: size.width, height: size.height - (show ? 84 : 0) }
  const cover = photo && Math.max(space.width / photo.width, space.height / photo.height)
  const place =
    photo &&
    (frame
      ? placePhoto(frame, photo, space)
      : {
          width: photo.width * cover!,
          height: photo.height * cover!,
          left: (size.width - photo.width * cover!) / 2,
          top: (space.height - photo.height * cover!) / 2,
        })
  const name = font.uppercase ? band.name.toUpperCase() : band.name
  const words: string[] = name.split(/\s+/).filter(Boolean)
  const longest = Math.max(...words.map((w) => w.length), 1)
  const nameSize = Math.min(
    210,
    Math.floor(1000 / (longest * 0.5 * font.width)),
    Math.floor(440 / words.length)
  )

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: theme.background }}>
        {photo && place && (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={photo.src} width={place.width} height={place.height} style={{ position: 'absolute', left: place.left, top: place.top }} />
        )}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size.width,
            height: size.height,
            backgroundImage: `linear-gradient(90deg, ${theme.background} 0%, ${theme.background}00 75%)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 48,
            bottom: show ? 116 : 48,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Name',
            fontSize: nameSize,
            lineHeight: font.leading,
            color: theme.text,
          }}
        >
          {words.map((word, i) => (
            <div key={i}>{word}</div>
          ))}
        </div>
        {show && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              bottom: 0,
              width: size.width,
              height: 84,
              display: 'flex',
              alignItems: 'center',
              padding: '0 48px',
              background: accent,
              color: contrast(accent, theme.text) > contrast(accent, theme.background) ? theme.text : theme.background,
              fontFamily: 'Label',
              fontSize: 40,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            }}
          >
            {[
              'Next',
              new Date(show.show_date + 'T12:00:00Z').toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              }),
              show.venue_name,
              show.city,
            ]
              .filter(Boolean)
              .join(' · ')
              .toUpperCase()}
          </div>
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        ...(nameFont ? [{ name: 'Name', data: nameFont }] : []),
        ...(labelFont ? [{ name: 'Label', data: labelFont }] : []),
      ],
      headers: { 'Cache-Control': 'public, max-age=300' },
    }
  )
}
