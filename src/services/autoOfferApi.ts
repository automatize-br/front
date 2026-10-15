import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IAutoOffer,
  IAutoOfferCapabilities,
  IAutoOfferCreate,
  IAutoOfferExecution,
  IAutoOfferFound,
  IAutoOfferListItem,
} from '../types/autoOffer.ts'

// ============================================================================
// Ofertas Automáticas (Beta) — API autônoma (/api/v1/auto-offers).
// ============================================================================

export interface IAutoOfferList {
  items: IAutoOfferListItem[]
  activeCount: number
  maxActive: number
}

export const autoOfferApi = {
  async list(): Promise<IAutoOfferList> {
    const response = await apiClient.get<ApiSuccess<IAutoOfferList>>('/auto-offers')
    return response.data.data
  },

  async create(payload: IAutoOfferCreate): Promise<IAutoOffer> {
    const response = await apiClient.post<ApiSuccess<IAutoOffer>>('/auto-offers', payload)
    return response.data.data
  },

  async getById(autoOfferId: string): Promise<{ autoOffer: IAutoOffer; executions: IAutoOfferExecution[] }> {
    const response = await apiClient.get<ApiSuccess<{ autoOffer: IAutoOffer; executions: IAutoOfferExecution[] }>>(
      `/auto-offers/${autoOfferId}`,
    )
    return response.data.data
  },

  async update(autoOfferId: string, patch: Partial<IAutoOfferCreate>): Promise<IAutoOffer> {
    const response = await apiClient.patch<ApiSuccess<IAutoOffer>>(`/auto-offers/${autoOfferId}`, patch)
    return response.data.data
  },

  async toggle(autoOfferId: string, enabled: boolean): Promise<IAutoOffer> {
    const response = await apiClient.post<ApiSuccess<IAutoOffer>>(`/auto-offers/${autoOfferId}/toggle`, { enabled })
    return response.data.data
  },

  async remove(autoOfferId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/auto-offers/${autoOfferId}`)
    return response.data.data
  },

  async capabilities(): Promise<IAutoOfferCapabilities> {
    const response = await apiClient.get<ApiSuccess<IAutoOfferCapabilities>>('/auto-offers/capabilities')
    return response.data.data
  },

  async preview(payload: {
    categories: IAutoOffer['categories']
    marketplaces?: string[]
    offersPerCategory?: number
    criterion?: string
  }): Promise<{ offers: IAutoOfferFound[] }> {
    const response = await apiClient.post<ApiSuccess<{ offers: IAutoOfferFound[] }>>('/auto-offers/preview', payload, {
      timeout: 60_000,
    })
    return response.data.data
  },

  async clearOffers(autoOfferId: string): Promise<{ removed: number }> {
    const response = await apiClient.post<ApiSuccess<{ removed: number }>>(`/auto-offers/${autoOfferId}/clear-offers`)
    return response.data.data
  },

  async runNow(autoOfferId: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiSuccess<{ message: string }>>(
      `/auto-offers/${autoOfferId}/run-now`,
      {},
      { timeout: 60_000 },
    )
    return response.data.data
  },
}
