import type { IMessageView } from '../../types/message.ts'
import type { ISendsToday } from '../../types/metrics.ts'
import { MARKETPLACE_LABELS } from '../../types/marketplace.ts'
import type { Marketplace } from '../../types/marketplace.ts'

export function usagePercent(used: number, limit: number): number {
  if (limit <= 0) return 0
  return Math.min(100, Math.round((used / limit) * 100))
}

export interface PlatformBar {
  key: string
  label: string
  marketplace: Marketplace | null
  count: number
}

export function platformBars(data: ISendsToday | undefined, maxBars = 5): PlatformBar[] {
  if (!data) return []

  const limit = Math.max(1, maxBars)
  const visible = data.byMarketplace.length > limit ? data.byMarketplace.slice(0, limit - 1) : data.byMarketplace
  const bars: PlatformBar[] = visible.map((item) => ({
    key: item.marketplace,
    label: MARKETPLACE_LABELS[item.marketplace],
    marketplace: item.marketplace,
    count: item.count,
  }))

  const overflow = data.byMarketplace
    .slice(visible.length)
    .reduce((sum, item) => sum + item.count, 0)
  const other = data.other > 0 ? data.other : 0

  if (overflow > 0 || other > 0) {
    bars.push({
      key: 'others',
      label: other > 0 ? 'Outros' : 'Outras lojas',
      marketplace: null,
      count: overflow + other,
    })
  }

  return bars
}

function scheduleTime(item: IMessageView): number {
  return item.scheduledAt ? new Date(item.scheduledAt).getTime() : 0
}

export function todaySchedules(items: IMessageView[], now: Date): IMessageView[] {
  return items
    .filter((item) => {
      if (!item.scheduledAt) return false
      const scheduled = new Date(item.scheduledAt)
      return (
        scheduled.getFullYear() === now.getFullYear() &&
        scheduled.getMonth() === now.getMonth() &&
        scheduled.getDate() === now.getDate()
      )
    })
    .sort((a, b) => scheduleTime(a) - scheduleTime(b))
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}
