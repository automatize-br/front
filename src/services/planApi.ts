import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPlan, IMySubscription, IPlanCheckout, IPlanCreatePayload, IPlanUpdatePayload } from '../types/plan.ts'
import type { IPlanLimitsResponse } from '../types/user.ts'

// Planos e assinatura (billing em modo MOCK na Fase 1 — o provider real
// entra na Fase 8 sem mudar estes contratos).
export const planApi = {
  // Limites do plano do usuário autenticado — fonte para locks/badges/cards.
  // Nunca hardcodar limites no front.
  async getLimits(): Promise<IPlanLimitsResponse> {
    const response = await apiClient.get<ApiSuccess<IPlanLimitsResponse>>('/plan-limits')
    return response.data.data
  },

  async getPlans(): Promise<IPlan[]> {
    const response = await apiClient.get<ApiSuccess<IPlan[]>>('/plans')
    return response.data.data
  },

  // PÚBLICO: link de checkout da assinatura da plataforma (produto marcado no
  // catálogo). Sem hardcode — cada ambiente tem o seu produto.
  async getCheckout(): Promise<IPlanCheckout> {
    const response = await apiClient.get<ApiSuccess<IPlanCheckout>>('/plans/checkout')
    return response.data.data
  },

  // ADMIN: lista TODOS os planos (ativos e inativos) para gestão.
  async getAllPlans(): Promise<IPlan[]> {
    const response = await apiClient.get<ApiSuccess<IPlan[]>>('/plans?active=false')
    return response.data.data
  },

  // ADMIN: cria um plano novo (nickname precisa ser um nível vendável livre).
  async createPlan(payload: IPlanCreatePayload): Promise<IPlan> {
    const response = await apiClient.post<ApiSuccess<IPlan>>('/plans', payload)
    return response.data.data
  },

  // ADMIN: edita um plano (inclusive `active`, `limits` e `features`).
  async updatePlan(planId: string, patch: IPlanUpdatePayload): Promise<IPlan> {
    const response = await apiClient.put<ApiSuccess<IPlan>>(`/plans/${encodeURIComponent(planId)}`, patch)
    return response.data.data
  },

  // ADMIN: exclui o plano (soft delete — o registro sai das listagens e o
  // histórico de assinaturas é preservado).
  async deletePlan(planId: string): Promise<{ deleted: boolean }> {
    const response = await apiClient.delete<ApiSuccess<{ deleted: boolean }>>(`/plans/${encodeURIComponent(planId)}`)
    return response.data.data
  },

  // ADMIN: marca o plano como ASSINATURA da plataforma (desativa os demais).
  async setPlanSubscription(planId: string): Promise<IPlan> {
    const response = await apiClient.post<ApiSuccess<IPlan>>(`/plans/${encodeURIComponent(planId)}/subscription`)
    return response.data.data
  },

  async getMySubscription(): Promise<IMySubscription> {
    const response = await apiClient.get<ApiSuccess<IMySubscription>>('/subscription/me')
    return response.data.data
  },

  async cancel(): Promise<{
    subscription: IMySubscription['subscription']
    providerCancelRequired?: boolean
    providerCancelUrl?: string
  }> {
    const response = await apiClient.post<
      ApiSuccess<{
        subscription: IMySubscription['subscription']
        providerCancelRequired?: boolean
        providerCancelUrl?: string
      }>
    >('/subscription/cancel')
    return response.data.data
  },
}
