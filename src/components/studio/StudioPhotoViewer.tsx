'use client'
import { useEffect, useRef } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

/** Full-screen photo viewer: count and close on top, the photo, arrows underneath. */
export function StudioPhotoViewer({
  images,
  index,
  onIndex,
  close,
}: {
  images: { url: string; alt: string }[]
  index: number
  onIndex: (index: number) => void
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const touchStart = useRef<number | null>(null)
  const image = images[index]
  const step = (delta: number) => onIndex((index + delta + images.length) % images.length)

  useEffect(() => {
    const dialog = ref.current!
    const prior = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="studio-viewer"
      aria-label="Photo viewer"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') step(-1)
        if (event.key === 'ArrowRight') step(1)
      }}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0].clientX
      }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return
        const moved = event.changedTouches[0].clientX - touchStart.current
        if (Math.abs(moved) > 50) step(moved < 0 ? 1 : -1)
        touchStart.current = null
      }}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm tabular-nums" aria-live="polite">
          {index + 1} / {images.length}
        </span>
        <button type="button" aria-label="Close photo viewer" autoFocus onClick={close}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <Image unoptimized fill src={image.url} alt={image.alt} className="object-contain" />
      </div>
      {image.alt && <p className="px-4 pt-3 text-center text-sm">{image.alt}</p>}
      <div className="flex min-h-20 items-center justify-center gap-4 p-4">
        {images.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" onClick={() => step(-1)}>
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => step(1)}>
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </dialog>
  )
}
