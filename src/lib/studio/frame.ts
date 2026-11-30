// The part of a photo that must always be seen, saved in look.focus as
// "frame left top width height" in percentages of the photo.
export type Frame = { x: number; y: number; w: number; h: number }

export const framePattern = /^frame( (100|\d{1,2})){4}$/

export function readFrame(value: string): Frame | null {
  if (!framePattern.test(value)) return null
  const [x, y, w, h] = value.split(' ').slice(1).map(Number)
  return w && h ? { x, y, w, h } : null
}

export const writeFrame = ({ x, y, w, h }: Frame) =>
  ['frame', x, y, w, h].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' ')

type Size = { width: number; height: number }

/**
 * Where to draw the photo: as large as it can be while filling the space, but never so large that
 * the framed part is cut off or slides behind the name.
 */
export function placePhoto(frame: Frame, photo: Size, space: Size) {
  const wide = space.width > 760
  // The part of the hero no text sits on: the top on phones, the right side on wide screens.
  const safe = wide
    ? { left: space.width * 0.2, right: space.width, top: 0, bottom: space.height * 0.92 }
    : { left: 0, right: space.width, top: 0, bottom: space.height * 0.5 }
  const fw = (photo.width * frame.w) / 100
  const fh = (photo.height * frame.h) / 100
  const scale = Math.min(
    Math.max(space.width / photo.width, space.height / photo.height),
    (safe.right - safe.left) / fw,
    (safe.bottom - safe.top) / fh
  )
  const width = photo.width * scale
  const height = photo.height * scale
  const fx = (photo.width * frame.x * scale) / 100
  const fy = (photo.height * frame.y * scale) / 100
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

  function place(full: number, drawn: number, from: number, size: number, low: number, high: number, gap: number) {
    const centred = (low + high) / 2 - (from + size / 2)
    // Cover the space when the photo is big enough, otherwise sit it at the gap position.
    const covered = drawn >= full ? clamp(centred, full - drawn, 0) : gap
    // The framed part wins over covering.
    return clamp(covered, low - from, high - from - size)
  }
  return {
    width,
    height,
    left: place(space.width, width, fx, (fw * scale), safe.left, safe.right, (space.width - width) / 2),
    // A short photo on a wide screen sits level with the name, not stranded at the top.
    top: place(space.height, height, fy, fh * scale, safe.top, safe.bottom, wide ? (space.height - height) * 0.65 : 0),
  }
}
