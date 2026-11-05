import type { IMessageView } from '../../types/message.ts'

export function usagePercent(used: number, limit: number): number {
  if (limit <= 0) return 0
  return Math.min(100, Math.round((used / limit) * 100))
}

export const SEND_SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  scheduled: 'Agendados',
  bulk: 'Em massa',
  automation: 'Automações',
  autoOffer: 'Ofertas automáticas',
  webhook: 'Integrações',
  unknown: 'Outros',
}

export function sendSourceBreakdown(
  bySource: Record<string, number> | undefined,
): Array<{ key: string; label: string; count: number }> {
  if (!bySource) return []
  return Object.entries(bySource)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, label: SEND_SOURCE_LABELS[key] ?? 'Outros', count }))
    .sort((a, b) => b.count - a.count)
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
