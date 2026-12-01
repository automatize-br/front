import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPlanCheckout, IPlanCheckoutPayload, PlanGateway } from '../types/planCheckout.ts'

// ============================================================================
// Links de checkout por gateway (Cakto × PerfectPay).
// O webhook resolve o plano por `{gateway, externalId}` usando essa tabela.
// ============================================================================

export const planCheckoutApi = {
  async list(gateway?: PlanGateway | 'all'): Promise<IPlanCheckout[]> {
    const query = gateway && gateway !== 'all' ? `?gateway=${gateway}` : ''
    const response = await apiClient.get<ApiSuccess<IPlanCheckout[]>>(`/admin/plan-checkouts${query}`)
    return response.data.data
  },

  async create(payload: IPlanCheckoutPayload): Promise<IPlanCheckout> {
    const response = await apiClient.post<ApiSuccess<IPlanCheckout>>('/admin/plan-checkouts', payload)
    return response.data.data
  },

  async update(planCheckoutId: string, payload: Partial<IPlanCheckoutPayload>): Promise<IPlanCheckout> {
    const response = await apiClient.put<ApiSuccess<IPlanCheckout>>(
      `/admin/plan-checkouts/${planCheckoutId}`,
      payload,
    )
    return response.data.data
  },

  async deactivate(planCheckoutId: string): Promise<IPlanCheckout> {
    const response = await apiClient.delete<ApiSuccess<IPlanCheckout>>(
      `/admin/plan-checkouts/${planCheckoutId}`,
    )
    return response.data.data
  },
}
