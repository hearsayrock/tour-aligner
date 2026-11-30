'use client'
import { useEffect, useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { buttonBaseClass } from '@/components/ui/primitives'
import { musicServices, spotifyEmbed, type ArtistSong, type MusicService } from '@/lib/studio/model'
import { listeningLinks } from '@/lib/studio/songs'
import { appleArtist, loadAppleSongs, type AppleSong } from '@/lib/studio/apple'

const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

/** The Music tab: the artist's songs, one player, then links to the full songs. */
export function ArtistMusic({
  songs,
  playable,
  links,
  play,
  preview,
  playingId,
}: {
  songs: ArtistSong[]
  /** Ids of the added songs the docked player can play. */
  playable: string[]
  /** The artist's own service links as [field, url]. */
  links: [string, string][]
  play: (id: string) => void
  preview: (songs: AppleSong[], index: number) => void
  playingId?: number
}) {
  // One list and one player: songs come from the Apple Music artist link. Without it,
  // Spotify's own box is the only way to name an artist's songs.
  const link = (field: string) => links.find(([key]) => key === field)?.[1] ?? ''
  const apple = link('apple_music_url')
  const artist = appleArtist(apple)
  const [appleList, setAppleList] = useState<{ link: string; songs?: AppleSong[] }>({ link: '' })
  useEffect(() => {
    const found = appleArtist(apple)
    if (!found) return
    let current = true
    loadAppleSongs(found)
      .then((songs) => current && setAppleList({ link: apple, songs }))
      .catch(() => current && setAppleList({ link: apple }))
    return () => {
      current = false
    }
  }, [apple])

  const loading = !!artist && appleList.link !== apple
  const found = (!!artist && appleList.link === apple && appleList.songs) || []
  const spotifyLink = link('spotify_url')
  const spotify =
    !loading && !found.length && spotifyLink.includes('/artist/') ? spotifyEmbed(spotifyLink) : ''
  // Spotify first among the links out (most listeners use it), then Apple Music, then the rest.
  const rank = (key: string) => ['spotify_url', 'apple_music_url', key].indexOf(key)
  const services = [...links].sort(([a], [b]) => rank(a) - rank(b))

  return (
    <div className="artist-music">
      {!!found.length && (
        <button type="button" className={buttonBaseClass() + ' artist-accent'} onClick={() => preview(found, 0)}>
          <Play size={16} fill="currentColor" aria-hidden="true" /> Play all
        </button>
      )}

      {loading && <p role="status">Loading songs…</p>}
      {!!artist && !loading && !found.length && !spotify && (
        <p role="alert">Songs could not be loaded from Apple Music.</p>
      )}
      {!!found.length && (
        <ol className="artist-tracks" aria-label="Songs">
          {found.map((song, i) => (
            <li key={song.id} data-current={song.id === playingId || undefined}>
              <span aria-hidden="true">{i + 1}</span>
              {song.art && (
                // eslint-disable-next-line @next/next/no-img-element -- Apple's artwork, shown as supplied
                <img className="artist-track-art" src={song.art} alt="" width={44} height={44} loading="lazy" />
              )}
              <button type="button" aria-label={'Play preview of ' + song.title} onClick={() => preview(found, i)}>
                <strong>{song.title}</strong>
                <small>{song.release}</small>
              </button>
              <time>{clock(song.seconds)}</time>
            </li>
          ))}
        </ol>
      )}

      {spotify && (
        <iframe
          className="artist-service-list"
          title="Top songs on Spotify"
          src={spotify}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      )}

      {!!songs.length && (
        <ol className="artist-tracks" aria-label="Featured songs">
          {songs.map((song, i) => (
            <li key={song.id}>
              <span aria-hidden="true">{i + 1}</span>
              {playable.includes(song.id) ? (
                <button type="button" aria-label={'Open player for ' + song.title} onClick={() => play(song.id)}>
                  <strong>{song.title}</strong>
                </button>
              ) : (
                <div>
                  <strong>{song.title}</strong>
                </div>
              )}
              {listeningLinks(song).map((link) => (
                <a
                  key={link.key}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  title={'Open on ' + link.label}
                  aria-label={'Open ' + song.title + ' on ' + link.label}
                >
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              ))}
            </li>
          ))}
        </ol>
      )}

      <div className="artist-music-bar">
        {services.map(([key, url]) => (
          <a
            key={key}
            className={buttonBaseClass('secondary') + ' artist-outline'}
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            Open on {musicServices[key as MusicService]} <ExternalLink size={16} aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  )
}
