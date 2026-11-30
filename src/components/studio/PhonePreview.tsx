'use client'
import { useEffect, useRef, useState } from 'react'
import { PREVIEW_DATA, PREVIEW_READY, type SetupPreviewData } from '@/lib/studio/preview'
import './setup.css'

// A real phone viewport, scaled to fit the space it is given.
const width = 390
const height = 844
const bezel = 16

export function PhonePreview({
  data,
  interactive = false,
}: {
  data: SetupPreviewData
  /** Lets the editor tap through the tabs. Setup only looks. */
  interactive?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const latest = useRef(data)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    latest.current = data
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_DATA, data }, location.origin)
  }, [data])

  useEffect(() => {
    function ready(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== PREVIEW_READY) return
      frame.current?.contentWindow?.postMessage(
        { type: PREVIEW_DATA, data: latest.current },
        location.origin
      )
    }
    window.addEventListener('message', ready)
    const observer = new ResizeObserver(([entry]) =>
      setScale(
        Math.min(
          1,
          (entry.contentRect.width - bezel) / (width + bezel),
          (entry.contentRect.height - bezel) / (height + bezel)
        )
      )
    )
    if (host.current) observer.observe(host.current)
    return () => {
      window.removeEventListener('message', ready)
      observer.disconnect()
    }
  }, [])

  return (
    <div ref={host} className="relative h-full min-h-0 w-full overflow-hidden">
      <div
        className="setup-phone"
        style={{ width: width + bezel, height: height + bezel, scale: Math.max(scale, 0) }}
      >
        <iframe
          ref={frame}
          src="/setup-preview"
          title="Your page on a phone"
          width={width}
          height={height}
          tabIndex={interactive ? 0 : -1}
          style={interactive ? { pointerEvents: 'auto' } : undefined}
        />
      </div>
    </div>
  )
}
