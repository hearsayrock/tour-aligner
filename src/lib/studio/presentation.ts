import { resolveFonts } from './fonts'
import type { StudioDoc } from './model'
import { getPreset } from './presets'

export function studioAppearance({ look }: StudioDoc) {
  const preset = getPreset(look.preset)
  const fonts = resolveFonts(look.fonts)
  return {
    fonts: { name: fonts.name.id, heading: fonts.heading.id, body: fonts.body.id },
    layout: look.layout, focus: look.focus, treatment: look.treatment, opacity: look.coverOpacity / 100,
    palette: { ...preset.theme, accent: look.accent || preset.theme.accent },
    light: preset.id === 'paper',
  }
}

export type StudioAppearance = ReturnType<typeof studioAppearance>

export function studioTitleFit(name: string, width: number) {
  return Math.min(20, 138 / Math.max(1, ...name.split(/\s+/).map(word => word.length)) / width)
}

export function studioDateLabel(date: string) {
  const day = new Date(date + 'T12:00:00')
  return isNaN(+day) ? date : day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function studioPagePresentation(kind: 'event' | 'venue', doc: StudioDoc, name: string, place: string) {
  const appearance = studioAppearance(doc)
  return {
    ...appearance,
    titleFit: studioTitleFit(name, resolveFonts(doc.look.fonts).name.width),
    kicker: kind === 'venue' ? 'Venue' : doc.fields.event_date ? studioDateLabel(doc.fields.event_date) : 'Event',
    place, tagline: doc.fields.tagline || '',
  }
}

export type StudioPagePresentation = ReturnType<typeof studioPagePresentation>
