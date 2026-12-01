import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPollResults, IPollSummary } from '../types/poll.ts'

export const pollApi = {
  async list(limit = 20): Promise<IPollSummary[]> {
    const response = await apiClient.get<ApiSuccess<IPollSummary[]>>('/polls', { params: { limit } })
    return response.data.data
  },

  /** Exclui a enquete (cancela antes se estiver agendada). */
  async remove(messageId: string): Promise<{ deleted: boolean; cancelled: boolean }> {
    const response = await apiClient.delete<ApiSuccess<{ deleted: boolean; cancelled: boolean }>>(
      `/polls/${encodeURIComponent(messageId)}`,
    )
    return response.data.data
  },

  async results(messageId: string): Promise<IPollResults> {
    const response = await apiClient.get<ApiSuccess<IPollResults>>(`/polls/${encodeURIComponent(messageId)}`)
    return response.data.data
  },
}
