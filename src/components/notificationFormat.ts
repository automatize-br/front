import { AlertTriangle, Bell, Clock, Gauge } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// ============================================================================
// notificationFormat — tom visual e hora relativa dos avisos do sino.
// ============================================================================

export interface NotificationTone {
  icon: LucideIcon
  className: string
}

const CLOCK_TYPES = new Set(['SEND_POSTPONED', 'SEND_CANCELLED_PACING', 'MANUAL_NEXT_AUTOMATIC'])

const GAUGE_TYPES = new Set([
  'PLAN_LIMIT_REACHED',
  'PLAN_LIMIT_WARNING',
  'DAILY_OFFER_LIMIT_REACHED',
  'CONFIG_EXCEEDS_PLAN',
  'CONFIG_PLATFORM_UNAVAILABLE',
  'SEARCH_BUDGET_EXHAUSTED',
])

const ALERT_TYPES = new Set([
  'WHATSAPP_DISCONNECTED',
  'GROUP_UNAVAILABLE',
  'AUTO_OFFER_QUEUE_STUCK',
  'CANCEL_PROVIDER_REQUIRED',
  'ATTRIBUTION_MISSING',
])

export function notificationTone(type: string): NotificationTone {
  if (CLOCK_TYPES.has(type)) return { icon: Clock, className: 'bg-primary/10 text-primary' }
  if (GAUGE_TYPES.has(type)) return { icon: Gauge, className: 'bg-warning-soft text-warning' }
  if (ALERT_TYPES.has(type)) return { icon: AlertTriangle, className: 'bg-danger/10 text-danger' }
  return { icon: Bell, className: 'bg-hover text-muted' }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatRelativeTime(iso: string, now: Date): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const diffMs = now.getTime() - date.getTime()
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  const hours = Math.floor(diffMs / 3_600_000)
  if (hours < 24 && sameDay) return `há ${hours} h`

  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return `ontem, ${time}`
  }

  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}, ${time}`
}
