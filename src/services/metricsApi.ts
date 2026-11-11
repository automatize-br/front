import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IMetricsOverview, ISendsToday } from '../types/metrics.ts'

// ============================================================================
// Métricas — visão geral (agregados reais da API).
// ============================================================================

export const metricsApi = {
  async getOverview(): Promise<IMetricsOverview> {
    const response = await apiClient.get<ApiSuccess<IMetricsOverview>>('/metrics/overview')
    return response.data.data
  },

  async getSendsToday(): Promise<ISendsToday> {
    const response = await apiClient.get<ApiSuccess<ISendsToday>>('/metrics/sends-today')
    return response.data.data
  },
}
