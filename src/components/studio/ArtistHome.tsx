import Image from 'next/image'
import type { CSSProperties, ReactNode } from 'react'
import { artistTypes, type StudioDoc } from '@/lib/studio/model'
import { resolveFonts } from '@/lib/studio/fonts'
import { StudioEditSection } from './StudioEditSection'

export function ArtistHome({
  doc,
  name,
  place,
  genres,
  artwork,
  facts,
  nextShow,
  actions,
  onEdit,
}: {
  doc: StudioDoc
  name: string
  place: string
  genres: string[]
  artwork: ReactNode
  facts: ReactNode
  /** Phone only; wider screens show the next show in the side column. */
  nextShow: ReactNode
  actions: ReactNode
  onEdit?: (panel: string) => void
}) {
  function section(panel: string, label: string, child: ReactNode) {
    return (
      <StudioEditSection label={label} onEdit={onEdit && (() => onEdit(panel))}>
        {child}
      </StudioEditSection>
    )
  }
  const words = name.split(/\s+/).filter(Boolean)
  const radius = doc.fields.touring_radius
  const chips = [
    ...genres,
    doc.fields.set_length_min && doc.fields.set_length_min + ' min set',
    radius && radius[0].toUpperCase() + radius.slice(1),
  ].filter(Boolean)
  // The name is sized from its longest word and the font's width, so any name fills the hero.
  const fit = {
    '--artist-name-fit': Math.max(...words.map((w) => w.length), 1) * 0.5 * resolveFonts(doc.look.fonts).name.width,
    '--artist-name-lines': Math.max(words.length, 1),
  } as CSSProperties
  return (
    <section className="artist-hero">
      {artwork}
      <div className="artist-hero-body">
        <div className="artist-hero-intro">
          {section(
            'Look',
            'Change photo',
            doc.look.avatar && (
              <Image
                src={doc.look.avatar}
                width={68}
                height={68}
                unoptimized
                alt=""
                className="studio-avatar"
              />
            )
          )}
          {section(
            'Identity',
            'Edit identity',
            <div>
              <p className="studio-kicker">
                {[artistTypes[doc.fields.artist_type] ?? 'Band', place].filter(Boolean).join(' · ')}
              </p>
              <h1 style={fit}>
                {words.map((word, i) => (
                  <span key={i}>{word} </span>
                ))}
              </h1>
            </div>
          )}
          {section(
            'Tagline',
            'Edit tagline',
            doc.fields.tagline && <p className="studio-tagline">{doc.fields.tagline}</p>
          )}
        </div>
        <div className="artist-hero-bottom">
          {section(
            'Genres',
            'Edit genres',
            <ul className="studio-chips">
              {chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          )}
          {nextShow}
          <div className="studio-actions artist-actions">{actions}</div>
        </div>
      </div>
      {facts}
    </section>
  )
}
