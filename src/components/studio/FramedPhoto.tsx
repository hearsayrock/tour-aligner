'use client'
import { useEffect, useRef, useState } from 'react'
import { placePhoto, type Frame } from '@/lib/studio/frame'

/** The hero photo, placed so the artist's framed part always shows. Edges that fall short fade out. */
export function FramedPhoto({ src, frame }: { src: string; frame: Frame }) {
  const host = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const [photo, setPhoto] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSpace({ width: entry.contentRect.width, height: entry.contentRect.height })
    )
    if (host.current) observer.observe(host.current)
    return () => observer.disconnect()
  }, [])

  const ready = space.width > 0 && photo.width > 0
  const box = ready ? placePhoto(frame, photo, space) : null
  const fade = (short: boolean, stop: string) => (short ? 'transparent' : 'black') + ' ' + stop
  const mask = box
    ? [
        `linear-gradient(to bottom, ${fade(box.top > 1, '0%')}, black 12%, black 70%, ${fade(box.top + box.height < space.height - 1, '100%')})`,
        `linear-gradient(to right, ${fade(box.left > 1, '0%')}, black 10%, black 90%, ${fade(box.left + box.width < space.width - 1, '100%')})`,
      ].join(', ')
    : undefined

  return (
    <div ref={host} className="studio-framed">
      {/* eslint-disable-next-line @next/next/no-img-element -- sized by hand from its own shape */}
      <img
        src={src}
        alt=""
        ref={(img) => {
          if (img?.complete && img.naturalWidth && !photo.width)
            setPhoto({ width: img.naturalWidth, height: img.naturalHeight })
        }}
        onLoad={(event) =>
          setPhoto({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })
        }
        style={{ ...box, opacity: box ? 1 : 0, maskImage: mask, maskComposite: 'intersect' }}
      />
    </div>
  )
}
