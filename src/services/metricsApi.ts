import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IMetricsOverview,
  IMetricsPerformance,
  IMetricsPerformanceParams,
  IMetricsSyncResult,
  ISendsToday,
} from '../types/metrics.ts'

// ============================================================================
// Métricas — visão geral (agregados reais da API).
// ============================================================================

export const metricsApi = {
  async getOverview(): Promise<IMetricsOverview> {
    const response = await apiClient.get<ApiSuccess<IMetricsOverview>>('/metrics/overview')
    return response.data.data
  },

  async getPerformance(params: IMetricsPerformanceParams): Promise<IMetricsPerformance> {
    const response = await apiClient.get<ApiSuccess<IMetricsPerformance>>('/metrics/performance', {
      params: { ...params },
    })
    return response.data.data
  },

  async syncPerformance(): Promise<IMetricsSyncResult> {
    const response = await apiClient.post<ApiSuccess<IMetricsSyncResult>>('/metrics/performance/sync', {})
    return response.data.data
  },

  async getSendsToday(): Promise<ISendsToday> {
    const response = await apiClient.get<ApiSuccess<ISendsToday>>('/metrics/sends-today')
    return response.data.data
  },
}
