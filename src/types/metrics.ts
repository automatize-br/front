// ============================================================================
// Métricas — tipos (espelham `GET /metrics/overview`).
// ============================================================================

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
