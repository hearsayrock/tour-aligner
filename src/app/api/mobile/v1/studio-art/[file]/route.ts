import path from 'node:path'
import sharp from 'sharp'
import { HERO_SAMPLES } from '@/lib/studio/presets'

// Render Studio's filtered SVGs at build time so native image decoders receive the complete artwork.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return HERO_SAMPLES.map(({ id }) => ({ file: `${id}.webp` }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const sample = HERO_SAMPLES.find(({ id }) => `${id}.webp` === file)
  if (!sample) return new Response(null, { status: 404 })

  const image = await sharp(path.join(process.cwd(), 'public', sample.src)).webp({ quality: 90 }).toBuffer()
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } })
}
