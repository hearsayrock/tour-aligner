import { resolveFonts } from './fonts'
import { artistTypes, type StudioDoc } from './model'
import { studioAppearance } from './presentation'

// The Studio phone preview and the app consume the same published presentation values.
export function artistPresentation(doc: StudioDoc, name: string, place: string, genres: string[]) {
  const { look, fields } = doc
  const fonts = resolveFonts(look.fonts)
  const type = fields.artist_type || 'band'
  const words = name.trim().split(/\s+/)
  const radius = fields.touring_radius
  return {
    kicker: [artistTypes[type] ?? 'Band', place].filter(Boolean).join(' · '),
    chips: [...genres, fields.set_length_min && fields.set_length_min + ' min set',
      radius && radius[0].toUpperCase() + radius.slice(1)].filter(Boolean),
    words,
    nameFit: Math.max(1, ...words.map(word => word.length)) * 0.5 * fonts.name.width,
    solo: type === 'solo' || type === 'dj',
    ...studioAppearance(doc),
  }
}

export type ArtistPresentation = ReturnType<typeof artistPresentation>

export function darkAccentInk(hex: string) {
  const rgb = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.179
}
