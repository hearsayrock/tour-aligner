/**
 * FLUTTER HANDOFF: ThemePicker
 * Widget: StatelessWidget, a two column grid of selectable theme cards
 * Tokens: --tads-ink, --tads-radius-2xl; the swatch colors are the artist's palette (data)
 */
import { THEME_PRESETS } from '@/lib/studio/presets'

export function ThemePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {THEME_PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
          className="rounded-ds-2xl p-3 text-left focus-visible:outline-2 focus-visible:outline-ink"
          style={{
            background: p.theme.surface,
            color: p.theme.text,
            outline: value === p.id ? `3px solid ${p.theme.accent}` : undefined,
            outlineOffset: 2,
          }}
        >
          <span className="flex gap-1.5" aria-hidden>
            {[p.theme.background, p.theme.accent, p.theme.text].map((color, i) => (
              <span
                key={i}
                className="h-6 w-6 rounded-full border border-ink/25"
                style={{ background: color }}
              />
            ))}
          </span>
          <span className="mt-2 block font-ds-display text-xl font-extrabold uppercase leading-none">
            {p.label}
          </span>
          <span className="mt-1 block text-xs" style={{ color: p.theme.textMuted }}>
            {p.blurb}
          </span>
        </button>
      ))}
    </div>
  )
}
