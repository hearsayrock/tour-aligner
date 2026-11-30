'use client'
/**
 * FLUTTER HANDOFF: ArtistPhotos (ArtistCover, ArtistGallery)
 * Widget: StatefulWidget, bodies of the editor bottom sheet (upload in progress and error are state)
 * Tokens: --ta-accent, --ta-on-accent, --ta-muted, --ta-surface-alt, --tads-radius-xl,
 *   --tads-radius-2xl, --tads-radius-full, --tads-space-*
 */
import { useRef, useState } from 'react'
import Image from 'next/image'
import { Camera, Check, X } from 'lucide-react'
import { buttonBaseClass, cx } from '@/components/ui/primitives'
import type {
  GalleryBlockContent,
  ProfilePageBlockDraft,
} from '@/components/profile-page/blocks/profile-page-blocks'
import { getPreset, THEME_PRESETS } from '@/lib/studio/presets'
import type { Look, StudioDoc } from '@/lib/studio/model'
import { uploadStudioPhoto } from '@/lib/studio/upload'
import { PhotoPosition } from './PhotoPosition'
import { chip, label } from './fieldStyles'
import './setup.css'

type Change = (fn: (d: StudioDoc) => StudioDoc) => void
const maxPhotos = 24
const styles = [
  ['natural', 'Natural'],
  ['mono', 'Black and white'],
  ['tinted', 'Tinted'],
]
const muted = 'text-sm text-text-secondary'

function useUpload(id: string, uploading: (busy: boolean) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function upload(files: File[], size: number, done: (url: string) => void) {
    setBusy(true)
    uploading(true)
    setError('')
    try {
      for (const file of files) done(await uploadStudioPhoto(file, 'artist', id, size))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload photo.')
    } finally {
      setBusy(false)
      uploading(false)
    }
  }
  return { busy, error, upload }
}

/** A button that opens the file picker. */
function Upload({
  text,
  variant = 'primary',
  multiple,
  busy,
  onFiles,
}: {
  text: string
  variant?: 'primary' | 'secondary'
  multiple?: boolean
  busy: boolean
  onFiles: (files: File[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
      <button
        type="button"
        disabled={busy}
        className={cx(buttonBaseClass(variant), variant === 'secondary' && 'artist-outline', 'w-full')}
        onClick={() => input.current?.click()}
      >
        <Camera size={18} aria-hidden /> {busy ? 'Getting your photo ready…' : text}
      </button>
    </>
  )
}

export function ArtistCover({
  id,
  doc,
  change,
  uploading,
}: {
  id: string
  doc: StudioDoc
  change: Change
  uploading: (busy: boolean) => void
}) {
  const { busy, error, upload } = useUpload(id, uploading)
  const look = (p: Partial<Look>) => change((d) => ({ ...d, look: { ...d.look, ...p } }))
  const { cover, avatar, focus, preset, treatment } = doc.look
  const own = !!cover && !cover.startsWith('/touraligner/samples/')
  return (
    <div className="space-y-5">
      {own ? (
        <div>
          <p className={label}>Circle what must always be seen</p>
          <PhotoPosition
            key={cover}
            src={cover}
            value={focus}
            saveStart={false}
            onChange={(next) => look({ focus: next })}
          />
          <p className={cx(muted, 'mt-1.5')}>
            Drag it to move it. Pull a side to stretch it around the whole band.
          </p>
        </div>
      ) : (
        <div className="relative aspect-video overflow-hidden rounded-ds-2xl bg-surface-2">
          <Image src={cover || getPreset(preset).heroArt} unoptimized fill alt="" className="object-cover" />
        </div>
      )}
      <Upload
        text={own ? 'Change photo' : 'Upload a photo or logo'}
        busy={busy}
        onFiles={([file]) => void upload([file], 1600, (url) => look({ cover: url, focus: 'center' }))}
      />
      {error && <p role="alert">{error}</p>}
      <div role="group" aria-label="Or start from artwork">
        <p className={label}>Or start from artwork</p>
        <div className="grid grid-cols-4 gap-2">
          {THEME_PRESETS.map((p) => {
            const selected = cover === p.heroArt
            return (
              <button
                key={p.id}
                type="button"
                aria-label={'Use ' + p.label + ' artwork'}
                aria-pressed={selected}
                onClick={() => look({ cover: p.heroArt, focus: 'center' })}
                className={cx(
                  'relative aspect-square overflow-hidden rounded-ds-xl border-2',
                  selected ? 'border-(--ta-accent)' : 'border-transparent',
                )}
              >
                <Image src={p.heroArt} unoptimized fill alt="" className="object-cover" />
                {selected && (
                  <Check
                    size={16}
                    aria-hidden
                    className="absolute right-1 top-1 rounded-full bg-(--ta-accent) text-(--ta-on-accent)"
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div role="group" aria-label="Photo style">
        <p className={label}>Photo style</p>
        <div className="flex flex-wrap gap-2">
          {styles.map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={treatment === value}
              onClick={() => look({ treatment: value })}
              className={cx(
                chip,
                treatment === value
                  ? 'border-(--ta-accent) bg-(--ta-accent) text-(--ta-on-accent)'
                  : 'border-border-strong text-ink',
              )}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={label}>Profile photo</p>
        <div className="flex items-center gap-3">
          <span className="relative h-14 w-14 flex-none overflow-hidden rounded-full bg-surface-2">
            {avatar && <Image src={avatar} unoptimized fill alt="" className="object-cover" />}
          </span>
          <div className="flex-1">
            <Upload
              text={avatar ? 'Change' : 'Upload'}
              variant="secondary"
              busy={busy}
              onFiles={([file]) => void upload([file], 400, (url) => look({ avatar: url }))}
            />
          </div>
          {avatar && (
            <button type="button" className={cx(muted, 'underline')} onClick={() => look({ avatar: '' })}>
              Remove
            </button>
          )}
        </div>
        <p className={cx(muted, 'mt-1.5')}>
          Used where artists are listed. It doesn&apos;t show on your page.
        </p>
      </div>
    </div>
  )
}

export function ArtistGallery({
  id,
  block,
  change,
  uploading,
}: {
  id: string
  block: ProfilePageBlockDraft
  change: Change
  uploading: (busy: boolean) => void
}) {
  const { busy, error, upload } = useUpload(id, uploading)
  const [removing, setRemoving] = useState('')
  const images = (block.content as GalleryBlockContent).images
  const save = (next: (images: GalleryBlockContent['images']) => GalleryBlockContent['images']) =>
    change((d) => ({
      ...d,
      blocks: d.blocks.map((b) =>
        b.id === block.id
          ? { ...b, content: { ...b.content, images: next((b.content as GalleryBlockContent).images) } }
          : b,
      ),
    }))
  return (
    <div className="space-y-4">
      {images.length < maxPhotos && (
        <Upload
          text="Add photos"
          multiple
          busy={busy}
          onFiles={(files) =>
            void upload(files.slice(0, maxPhotos - images.length), 900, (url) =>
              save((list) => [...list, { id: crypto.randomUUID(), url, alt: '' }]),
            )
          }
        />
      )}
      {error && <p role="alert">{error}</p>}
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-2" aria-label="Photos">
          {images.map((image, i) => (
            <li key={image.id} className="relative aspect-square overflow-hidden rounded-ds-xl">
              <Image src={image.url} unoptimized fill alt={image.alt} className="object-cover" />
              {removing === image.id ? (
                <button
                  type="button"
                  autoFocus
                  className="absolute inset-0 bg-(--ta-surface-alt)/90 text-sm font-semibold text-ink"
                  onBlur={() => setRemoving('')}
                  onClick={() => save((list) => list.filter((item) => item.id !== image.id))}
                >
                  Remove photo?
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={'Remove photo ' + (i + 1)}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-(--ta-surface-alt) text-ink"
                  onClick={() => setRemoving(image.id)}
                >
                  <X size={16} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
