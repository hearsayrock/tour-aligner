import { LinkifiedText } from '@/components/contact/LinkifiedText'
import { EmptyState } from '@/components/ui/primitives'
import { logisticsFields, logisticsLabels } from '@/lib/show-logistics'
import type { EventLogistics } from '@/types/database'

export function EventLogisticsDisplay({ logistics }: { logistics: EventLogistics | null }) {
  const rows = logisticsFields.filter(field => logistics?.[field])

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No pinned logistics yet"
        description="Load-in, soundcheck, set times, parking, and backline notes will appear here once the venue adds them."
        className="border-dashed py-8"
      />
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map(field => (
        <div key={field} className="rounded-2xl border border-border bg-surface px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">{logisticsLabels[field]}</p>
          <LinkifiedText text={logistics?.[field] ?? ''} className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink" />
        </div>
      ))}
    </div>
  )
}
