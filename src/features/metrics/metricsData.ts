export function formatCurrencyCents(cents: number): string {
  const value = (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `R$ ${value}`
}

export function deltaPercent(value: number, previous: number): number | null {
  if (previous === 0) return null
  const rounded = Math.round(((value - previous) / previous) * 1000) / 10
  return Object.is(rounded, -0) ? 0 : rounded
}

export function formatDelta(value: number): string {
  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return `${value > 0 ? '+' : ''}${formatted}%`
}

export function deltaPoints(value: number | null, previous: number | null): string | null {
  if (value === null || previous === null) return null
  const rounded = Math.round((value - previous) * 10) / 10
  const delta = Object.is(rounded, -0) ? 0 : rounded
  const formatted = delta.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return `${delta > 0 ? '+' : ''}${formatted} p.p.`
}

export function formatDayShort(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}
