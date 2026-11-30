'use client'
import { useEffect, useRef, useState } from 'react'
import { readFrame, writeFrame, type Frame } from '@/lib/studio/frame'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const smallest = 12

type Grip = 'move' | 'left' | 'right' | 'top' | 'bottom'

/**
 * The whole photo with a circle around what must always be seen. Drag it to move it, pull a side
 * to stretch it. Nothing is cropped away: phones and desktops work out their own view around it.
 */
export function PhotoPosition({
  src,
  value,
  onChange,
  saveStart = true,
}: {
  src: string
  value: string
  onChange: (value: string) => void
  /** Off when editing a live page, so just looking at the circle changes nothing. */
  saveStart?: boolean
}) {
  const [frame, setFrame] = useState<Frame | null>(() => readFrame(value))
  const drag = useRef<{ grip: Grip; x: number; y: number; start: Frame } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(frame)
  const report = useRef(onChange)
  useEffect(() => {
    report.current = onChange
  })

  function show(next: Frame) {
    latest.current = next
    setFrame(next)
  }
  // The phone preview redraws on release, not on every move.
  const commit = () => latest.current && report.current(writeFrame(latest.current))

  /** A new photo starts with a circle in the middle. */
  function loaded(img: HTMLImageElement) {
    if (latest.current) return
    const h = 45
    const w = Math.min(80, (h * img.naturalHeight) / img.naturalWidth)
    show({ x: (100 - w) / 2, y: (100 - h) / 2, w, h })
    if (saveStart) commit()
  }

  function start(grip: Grip, event: React.PointerEvent) {
    if (!frame) return
    event.preventDefault()
    event.stopPropagation()
    box.current?.setPointerCapture(event.pointerId)
    drag.current = { grip, x: event.clientX, y: event.clientY, start: frame }
  }

  function move(event: React.PointerEvent) {
    const d = drag.current
    if (!d || !box.current) return
    const rect = box.current.getBoundingClientRect()
    const dx = ((event.clientX - d.x) / rect.width) * 100
    const dy = ((event.clientY - d.y) / rect.height) * 100
    show(change(d.start, d.grip, dx, dy))
  }

  function change(from: Frame, grip: Grip, dx: number, dy: number): Frame {
    const next = { ...from }
    if (grip === 'move') {
      next.x = clamp(from.x + dx, 0, 100 - from.w)
      next.y = clamp(from.y + dy, 0, 100 - from.h)
    } else if (grip === 'right') next.w = clamp(from.w + dx, smallest, 100 - from.x)
    else if (grip === 'bottom') next.h = clamp(from.h + dy, smallest, 100 - from.y)
    else if (grip === 'left') {
      next.x = clamp(from.x + dx, 0, from.x + from.w - smallest)
      next.w = from.x + from.w - next.x
    } else {
      next.y = clamp(from.y + dy, 0, from.y + from.h - smallest)
      next.h = from.y + from.h - next.y
    }
    return next
  }

  function keys(event: React.KeyboardEvent) {
    const arrow = ({ ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] } as Record<string, number[]>)[event.key]
    if (!arrow || !frame) return
    event.preventDefault()
    const [dx, dy] = arrow
    // Shift stretches, plain arrows move.
    show(event.shiftKey ? change(change(frame, 'right', dx, 0), 'bottom', 0, dy) : change(frame, 'move', dx, dy))
    commit()
  }

  return (
    <div
      ref={box}
      className="setup-position"
      onPointerMove={move}
      onPointerUp={() => {
        if (!drag.current) return
        drag.current = null
        commit()
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a local file, shown at its own shape */}
      <img
        src={src}
        alt="Your photo"
        draggable={false}
        ref={(img) => {
          if (img?.complete && img.naturalWidth) queueMicrotask(() => loaded(img))
        }}
        onLoad={(event) => loaded(event.currentTarget)}
      />
      {frame && (
        <div
          role="group"
          tabIndex={0}
          aria-label="What must always be seen. Arrow keys move it, Shift and arrow keys stretch it."
          className="setup-frame"
          style={{ left: frame.x + '%', top: frame.y + '%', width: frame.w + '%', height: frame.h + '%' }}
          onPointerDown={(event) => start('move', event)}
          onKeyDown={keys}
        >
          {(['left', 'right', 'top', 'bottom'] as const).map((side) => (
            <span key={side} data-side={side} aria-hidden="true" onPointerDown={(event) => start(side, event)} />
          ))}
        </div>
      )}
    </div>
  )
}
