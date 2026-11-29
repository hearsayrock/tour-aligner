// An artist's songs from Apple's free iTunes lookup, read straight from the browser.
export type AppleSong = {
  id: number
  title: string
  release: string
  seconds: number
  preview: string
  url: string
  art: string
}

type Row = {
  wrapperType?: string
  trackId: number
  trackName: string
  collectionName: string
  trackCount: number
  trackNumber: number
  releaseDate: string
  trackTimeMillis: number
  previewUrl?: string
  trackViewUrl: string
  artworkUrl100?: string
}

export function appleArtist(link: string) {
  const match = link.match(
    /^https:\/\/music\.apple\.com\/([a-z]{2})\/artist\/(?:[^/?#]+\/)?(\d+)/
  )
  return match ? { country: match[1], id: match[2] } : null
}

/** Fullest release first, in track order. A demo or single repeat of an album song is dropped. */
export function appleSongs(rows: Row[]): AppleSong[] {
  const sorted = rows
    .filter((row) => row.wrapperType === 'track' && row.previewUrl)
    // The release with the most tracks wins a repeated title.
    .sort((a, b) => b.trackCount - a.trackCount || a.trackNumber - b.trackNumber)
  const seen = new Set<string>()
  return sorted
    .filter((row) => {
      const key = row.trackName
        .toLowerCase()
        .replace(/\s*[([](?:demo|hidden track|single)[^)\]]*[)\]]/g, '')
        .trim()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .map((row) => ({
      id: row.trackId,
      title: row.trackName,
      release: row.collectionName,
      seconds: Math.round(row.trackTimeMillis / 1000),
      preview: row.previewUrl!,
      url: row.trackViewUrl,
      art: row.artworkUrl100 ?? '',
    }))
}

export async function loadAppleSongs(artist: { country: string; id: string }) {
  const response = await fetch(
    `https://itunes.apple.com/lookup?id=${artist.id}&entity=song&limit=200&country=${artist.country}`
  )
  if (!response.ok) throw Error('Apple lookup failed')
  return appleSongs((await response.json()).results ?? [])
}

export type AppleMatch = { id: number; name: string; url: string; detail: string; art: string }

/** Artists on Apple Music with this name, each with a recent release so a band can recognise itself. */
export async function findAppleArtists(name: string): Promise<AppleMatch[]> {
  const simple = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const search = await fetch(
    'https://itunes.apple.com/search?entity=musicArtist&limit=10&term=' + encodeURIComponent(name)
  )
  if (!search.ok) return []
  const artists = (
    ((await search.json()).results ?? []) as {
      artistId: number
      artistName: string
      artistLinkUrl: string
      primaryGenreName?: string
    }[]
  )
    // Only the same name: a near miss is more confusing than no match.
    .filter((artist) => simple(artist.artistName) === simple(name))
    .slice(0, 3)
  if (!artists.length) return []
  const releases = await fetch(
    'https://itunes.apple.com/lookup?entity=album&limit=1&sort=recent&id=' +
      artists.map((artist) => artist.artistId).join(',')
  )
  const albums = (releases.ok ? ((await releases.json()).results ?? []) : []) as {
    wrapperType: string
    artistId: number
    collectionName: string
    artworkUrl100?: string
  }[]
  return artists.map((artist) => {
    const album = albums.find((row) => row.wrapperType === 'collection' && row.artistId === artist.artistId)
    return {
      id: artist.artistId,
      name: artist.artistName,
      url: artist.artistLinkUrl.split('?')[0],
      detail: [artist.primaryGenreName, album?.collectionName].filter(Boolean).join(' · '),
      art: album?.artworkUrl100 ?? '',
    }
  })
}
