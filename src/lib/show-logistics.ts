export const logisticsLabels = {
  load_in: 'Load-in',
  soundcheck: 'Soundcheck',
  set_times: 'Set times',
  backline: 'Backline / gear',
  artist_should_bring: 'Artists should bring',
  parking_access: 'Parking / access',
  notes: 'General notes',
} as const

export type LogisticsField = keyof typeof logisticsLabels
export const logisticsFields = Object.keys(logisticsLabels) as LogisticsField[]
export type LogisticsValues = Partial<Record<LogisticsField, string | null>>
export type LogisticsEdits = Partial<Record<LogisticsField, string>>

export function isLogisticsPatch(value: unknown): value is LogisticsEdits {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([key, text]) => Object.hasOwn(logisticsLabels, key) && typeof text === 'string')
}
