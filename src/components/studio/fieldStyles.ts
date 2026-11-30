import { cx } from '@/components/ui/primitives'

/** Field styles shared by artist setup and the artist editor popups. */
export const eyebrow = 'font-ds-mono text-xs font-semibold uppercase tracking-widest'
export const label = cx(eyebrow, 'mb-2 block text-text-secondary')
export const field =
  'h-12 w-full rounded-full border border-transparent bg-surface-2 px-4 text-base text-ink placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
export const chip =
  'inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
