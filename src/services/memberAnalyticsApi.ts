import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IMemberAnalytics, IMemberAnalyticsParams } from '../types/memberAnalytics.ts'

export const memberAnalyticsApi = {
  async get(params: IMemberAnalyticsParams): Promise<IMemberAnalytics> {
    const response = await apiClient.get<ApiSuccess<IMemberAnalytics>>('/groups/member-analytics', {
      params: { ...params },
    })
    return response.data.data
  },
}
