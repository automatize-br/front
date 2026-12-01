import type { Marketplace } from './marketplace.ts'

export type MonitorCaptureOutcome =
  | 'queued'
  | 'waiting'
  | 'scheduled'
  | 'sent'
  | 'send_failed'
  | 'refused'
  | 'failed'
  | 'expired'

export type MonitorDiscardReason =
  | 'MONITORING_OFF'
  | 'LOOP'
  | 'NO_LINK'
  | 'OWN_LINK'
  | 'MISSING_KEYWORD'
  | 'BLOCKED_KEYWORD'
  | 'MARKETPLACE_NOT_ALLOWED'
  | 'DUPLICATE'
  | 'MARKETPLACE_NOT_CONNECTED'
  | 'PRODUCT_NOT_FOUND'

export interface IMonitorCaptureView {
  captureId: string
  groupId: string
  groupName: string | null
  createdAt: string
  outcome: MonitorCaptureOutcome
  reason: MonitorDiscardReason | null
  reasonDetail: string | null
  textExcerpt: string
  marketplace: Marketplace | null
  title: string | null
  image: string | null
  price: number | null
  originalPrice: number | null
  autoOfferId: string | null
  autoOfferName: string | null
  scheduledAt: string | null
  sentAt: string | null
}

export interface IMonitorCaptureSummary {
  captured: number
  sent: number
  waiting: number
  refused: number
}

export interface IMonitorCapturePage {
  items: IMonitorCaptureView[]
  total: number
  page: number
  limit: number
  summary: IMonitorCaptureSummary
}

export type MonitorCapturePeriod = 'today' | 'yesterday' | '7' | '30'

export interface IMonitorCaptureQuery {
  groupId?: string
  bucket?: 'sent' | 'waiting' | 'refused'
  days?: 7 | 30
  period?: 'today' | 'yesterday'
  page: number
  limit: number
}
