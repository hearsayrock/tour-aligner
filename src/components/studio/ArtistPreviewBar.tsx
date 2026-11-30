'use client'
import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import type { AppleSong } from '@/lib/studio/apple'

/** The slim player for Apple's 30-second previews. One track at a time. */
export function ArtistPreviewBar({
  songs,
  index,
  onIndex,
  close,
}: {
  songs: AppleSong[]
  index: number
  onIndex: (index: number) => void
  close: () => void
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const song = songs[index]
  const step = (delta: number) => onIndex((index + delta + songs.length) % songs.length)

  useEffect(() => {
    // A browser may refuse to start sound on its own; the play button still works.
    void audio.current?.play().catch(() => setPlaying(false))
  }, [song.preview])

  return (
    <aside className="artist-dock artist-preview" aria-label="Song preview">
      <audio
        ref={audio}
        src={song.preview}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 30))}
        onEnded={() => step(1)}
      />
      <button
        type="button"
        className="artist-preview-play"
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      {song.art && (
        // eslint-disable-next-line @next/next/no-img-element -- Apple's artwork, shown as supplied
        <img className="artist-preview-art" src={song.art} alt="" width={48} height={48} />
      )}
      <div className="artist-preview-now">
        <strong>{song.title}</strong>
        {/* Apple's previews are credited and linked to the song. */}
        <a className="artist-preview-credit" href={song.url} target="_blank" rel="noreferrer">
          Preview from Apple Music <ExternalLink size={12} aria-hidden="true" />
        </a>
        <progress max={1} value={progress} aria-label="Preview progress" />
      </div>
      <div className="artist-transport">
        <button type="button" aria-label="Previous song" onClick={() => step(-1)}>
          <SkipBack size={18} />
        </button>
        <button type="button" aria-label="Next song" onClick={() => step(1)}>
          <SkipForward size={18} />
        </button>
      </div>
      <button type="button" className="artist-preview-close" aria-label="Close player" onClick={close}>
        <X size={18} />
      </button>
    </aside>
  )
}
