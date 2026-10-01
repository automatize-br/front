import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IAffiliateLink,
  IMarketplaceAccountView,
  IPaginated,
  Marketplace,
} from '../types/marketplace.ts'

export const marketplaceApi = {
  async listAccounts(): Promise<IMarketplaceAccountView[]> {
    const response = await apiClient.get<ApiSuccess<IMarketplaceAccountView[]>>('/platforms')
    return response.data.data
  },

  // Segredos mascarados (SECRET_MASK) são preservados no servidor
  async saveCredentials(marketplace: Marketplace, credentials: Record<string, unknown>): Promise<IMarketplaceAccountView> {
    const response = await apiClient.put<ApiSuccess<IMarketplaceAccountView>>(`/platforms/${marketplace}`, credentials)
    return response.data.data
  },

  // Onboarding: extrai credenciais de afiliado de um link de produto do usuário
  async parseLink(marketplace: Marketplace, link: string): Promise<Record<string, unknown>> {
    const response = await apiClient.post<ApiSuccess<{ credentials: Record<string, unknown> }>>(
      `/platforms/${marketplace}/parse-link`,
      { link },
    )
    return response.data.data.credentials
  },

  async testAccount(marketplace: Marketplace): Promise<IMarketplaceAccountView> {
    const response = await apiClient.post<ApiSuccess<IMarketplaceAccountView>>(`/platforms/${marketplace}/test`)
    return response.data.data
  },

  async deleteAccount(marketplace: Marketplace): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/platforms/${marketplace}`)
    return response.data.data
  },
}

export const linkConversionApi = {
  async convert(url: string): Promise<IAffiliateLink> {
    const response = await apiClient.post<ApiSuccess<IAffiliateLink>>('/link-conversion', { url })
    return response.data.data
  },

  async history(page = 1, limit = 10): Promise<IPaginated<IAffiliateLink>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IAffiliateLink>>>('/link-conversion/history', {
      params: { page, limit },
    })
    return response.data.data
  },
}
