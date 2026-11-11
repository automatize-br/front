// ============================================================================
// Métricas — tipos (espelham `GET /metrics/overview` e `/metrics/sends-today`).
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

export interface ISendsToday {
  day: string
  total: number
  byMarketplace: Array<{ marketplace: Marketplace; count: number }>
  other: number
}
