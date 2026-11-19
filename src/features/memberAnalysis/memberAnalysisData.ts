export type RangePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d'

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function toDay(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function rangeFromPreset(preset: RangePreset, now: Date): { from: string; to: string } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (preset === 'today') return { from: toDay(today), to: toDay(today) }
  if (preset === 'yesterday') {
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
    return { from: toDay(yesterday), to: toDay(yesterday) }
  }

  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90
  const from = new Date(today)
  from.setDate(from.getDate() - (days - 1))
  return { from: toDay(from), to: toDay(now) }
}

export function formatDayShort(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

export function formatSigned(value: number): string {
  const formatted = value.toLocaleString('pt-BR')
  return value > 0 ? `+${formatted}` : formatted
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? ''
}
