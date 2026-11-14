// ============================================================================
// Métricas — tipos (espelham `GET /metrics/overview`, `/metrics/sends-today` e `/metrics/performance`).
// ============================================================================

import type { Marketplace } from './marketplace.ts'

export interface IMetricsOverview {
  whatsapp: { connected: number; limit: number }
  groups: {
    totalGroups: number
    sendingActive: number
    sendingLimit: number
    monitoredActive: number
    monitoredLimit: number
  }
  messages: { total: number }
  plan: { level: string }
}

export type MetricsPeriod = 'today' | '7d' | '30d'
export type MetricsMarketplace = 'all' | 'shopee'

export interface IMetricValue {
  value: number
  previous: number
}

export interface IMetricRateValue {
  value: number | null
  previous: number | null
}

export interface IMetricsPerformancePoint {
  day: string
  clicks: number
  orders: number
  commissionCents: number
}

export interface IMetricsTopProduct {
  itemName: string
  imageUrl: string | null
  orders: number
  commissionCents: number
}

export interface IMetricsPerformance {
  period: MetricsPeriod
  marketplace: MetricsMarketplace
  from: string
  to: string
  previousFrom: string
  previousTo: string
  shopeeConnected: boolean
  lastSyncAt: string | null
  kpis: {
    commissionCents: IMetricValue
    orders: IMetricValue
    clicks: IMetricValue
    conversionRate: IMetricRateValue
  }
  series: IMetricsPerformancePoint[]
  topProducts: IMetricsTopProduct[]
}

export interface IMetricsPerformanceParams {
  period: MetricsPeriod
  marketplace: MetricsMarketplace
}

export interface IMetricsSyncResult {
  synced: number
  lastSyncAt: string | null
}

export interface ISendsToday {
  day: string
  total: number
  byMarketplace: Array<{ marketplace: Marketplace; count: number }>
  other: number
}
