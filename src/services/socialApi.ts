import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  SocialAccount,
  SocialAgencyLink,
  SocialAgencyOverview,
  SocialAgencyPlatform,
  SocialOAuthCallback,
  SocialOAuthStart,
  SocialPlatform,
  SocialStatus,
} from '../types/social.ts'

// ============================================================================
// API de Redes Sociais.
//
// `startOAuth` e o callback mock usam `withCredentials`: o nonce do OAuth vive
// num cookie HttpOnly e o callback público exige esse cookie.
// ============================================================================

export const socialApi = {
  async getStatus(): Promise<SocialStatus> {
    const response = await apiClient.get<ApiSuccess<SocialStatus>>('/social/status')
    return response.data.data
  },

  async listAccounts(platform?: SocialPlatform): Promise<SocialAccount[]> {
    const response = await apiClient.get<ApiSuccess<SocialAccount[]>>('/social/accounts', {
      ...(platform ? { params: { platform } } : {}),
    })
    return response.data.data
  },

  async startOAuth(platform: SocialPlatform): Promise<SocialOAuthStart> {
    const response = await apiClient.post<ApiSuccess<SocialOAuthStart>>(
      '/social/oauth/start',
      { platform },
      { withCredentials: true },
    )
    return response.data.data
  },

  async completeOAuth(ticket: string): Promise<SocialAccount> {
    const response = await apiClient.post<ApiSuccess<SocialAccount>>('/social/oauth/complete', {
      ticket,
    })
    return response.data.data
  },

  // Apenas para o provider `mock` em dev/staging: simula o retorno da
  // plataforma sem abrir uma página externa.
  async mockCallback(state: string): Promise<SocialOAuthCallback> {
    const response = await apiClient.get<ApiSuccess<SocialOAuthCallback>>('/social/oauth/callback', {
      params: { state, code: 'mock-code', format: 'json' },
      withCredentials: true,
    })
    return response.data.data
  },

  async disconnect(
    socialAccountId: string,
  ): Promise<{ socialAccountId: string; platform: SocialPlatform; disconnected: true }> {
    const response = await apiClient.delete<
      ApiSuccess<{ socialAccountId: string; platform: SocialPlatform; disconnected: true }>
    >(`/social/accounts/${socialAccountId}`)
    return response.data.data
  },

  // -------------------------------------------------------------------------
  // Programa de Agência (override de 10%)
  // -------------------------------------------------------------------------

  async getAgency(): Promise<SocialAgencyOverview> {
    const response = await apiClient.get<ApiSuccess<SocialAgencyOverview>>('/social/agency')
    return response.data.data
  },

  async requestAgencyLink(input: {
    platform: SocialAgencyPlatform
    handle: string
    acceptContract: boolean
  }): Promise<SocialAgencyLink> {
    const response = await apiClient.post<ApiSuccess<SocialAgencyLink>>(
      '/social/agency/link',
      input,
    )
    return response.data.data
  },
}
