import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  ICaktoEventDetail,
  ICaktoEventListQuery,
  ICaktoEventListResponse,
} from '../types/caktoEvent.ts'

// ============================================================================
// Logs do webhook da Cakto (admin). Lista paginada, detalhe, retry e exclusão
// (individual, selecionados ou em massa por filtro).
// ============================================================================

function queryString(query: ICaktoEventListQuery): string {
  const params = new URLSearchParams()
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  if (query.offset !== undefined) params.set('offset', String(query.offset))
  if (query.status) params.set('status', query.status)
  if (query.event) params.set('event', query.event)
  if (query.q?.trim()) params.set('q', query.q.trim())
  const serialized = params.toString()
  return serialized ? `?${serialized}` : ''
}

export const caktoEventApi = {
  async list(query: ICaktoEventListQuery = {}): Promise<ICaktoEventListResponse> {
    const response = await apiClient.get<ApiSuccess<ICaktoEventListResponse>>(
      `/integrations/cakto/events${queryString(query)}`,
    )
    return response.data.data
  },

  async get(caktoEventId: string): Promise<ICaktoEventDetail> {
    const response = await apiClient.get<ApiSuccess<{ event: ICaktoEventDetail }>>(
      `/integrations/cakto/events/${caktoEventId}`,
    )
    return response.data.data.event
  },

  async retry(caktoEventId: string): Promise<void> {
    await apiClient.post(`/integrations/cakto/events/${caktoEventId}/retry`)
  },

  async remove(caktoEventId: string): Promise<void> {
    await apiClient.delete(`/integrations/cakto/events/${caktoEventId}`)
  },

  async removeMany(payload: {
    ids?: string[]
    all?: boolean
    status?: string
    event?: string
    q?: string
    /** Atalho: apaga logs com mais de N dias (independente da retenção). */
    olderThanDays?: number
  }): Promise<number> {
    const response = await apiClient.post<ApiSuccess<{ deleted: number }>>(
      '/integrations/cakto/events/delete',
      payload,
    )
    return response.data.data.deleted
  },
}
