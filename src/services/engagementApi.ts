import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  EngagementAccount,
  EngagementEvent,
  EngagementEventStatus,
  EngagementOAuthStart,
  EngagementPlatform,
  EngagementRule,
  EngagementRuleInput,
  EngagementRuleUpdate,
  EngagementSimulation,
  EngagementStatus,
  EngagementSummary,
} from '../types/engagement.ts'

// ============================================================================
// API do add-on Engajamento.
//
// `startOAuth` e o callback usam `withCredentials`: o nonce do OAuth vive num
// cookie HttpOnly e o callback público exige esse cookie.
// ============================================================================

export const engagementApi = {
  async getStatus(): Promise<EngagementStatus> {
    const response = await apiClient.get<ApiSuccess<EngagementStatus>>('/engagement/status')
    return response.data.data
  },

  async listAccounts(platform?: EngagementPlatform): Promise<EngagementAccount[]> {
    const response = await apiClient.get<ApiSuccess<EngagementAccount[]>>('/engagement/accounts', {
      ...(platform ? { params: { platform } } : {}),
    })
    return response.data.data
  },

  async startOAuth(platform: EngagementPlatform): Promise<EngagementOAuthStart> {
    const response = await apiClient.post<ApiSuccess<EngagementOAuthStart>>(
      '/engagement/oauth/start',
      { platform },
      { withCredentials: true },
    )
    return response.data.data
  },

  // Apenas para o provider `mock` em dev/staging: conclui o OAuth sem abrir a
  // página da plataforma. O callback real é aberto pelo navegador e devolve
  // para `/engajamento#engagement_connected=1`.
  async mockCallback(state: string): Promise<EngagementAccount> {
    const response = await apiClient.get<ApiSuccess<EngagementAccount>>(
      '/engagement/oauth/callback',
      {
        params: { state, code: 'mock-code', format: 'json' },
        withCredentials: true,
      },
    )
    return response.data.data
  },

  async disconnect(
    engagementAccountId: string,
  ): Promise<{ engagementAccountId: string; platform: EngagementPlatform; disconnected: true }> {
    const response = await apiClient.delete<
      ApiSuccess<{
        engagementAccountId: string
        platform: EngagementPlatform
        disconnected: true
      }>
    >(`/engagement/accounts/${engagementAccountId}`)
    return response.data.data
  },

  // -------------------------------------------------------------------------
  // Regras
  // -------------------------------------------------------------------------

  async listRules(platform?: EngagementPlatform): Promise<EngagementRule[]> {
    const response = await apiClient.get<ApiSuccess<EngagementRule[]>>('/engagement/rules', {
      ...(platform ? { params: { platform } } : {}),
    })
    return response.data.data
  },

  async createRule(input: EngagementRuleInput): Promise<EngagementRule> {
    const response = await apiClient.post<ApiSuccess<EngagementRule>>('/engagement/rules', input)
    return response.data.data
  },

  async updateRule(
    engagementRuleId: string,
    input: EngagementRuleUpdate | EngagementRuleInput,
  ): Promise<EngagementRule> {
    // A conta e a plataforma da regra são imutáveis: o PATCH não as aceita.
    const body: Record<string, unknown> = { ...input }
    delete body['platform']
    delete body['engagementAccountId']

    const response = await apiClient.patch<ApiSuccess<EngagementRule>>(
      `/engagement/rules/${engagementRuleId}`,
      body,
    )
    return response.data.data
  },

  async archiveRule(engagementRuleId: string): Promise<EngagementRule> {
    const response = await apiClient.delete<ApiSuccess<EngagementRule>>(
      `/engagement/rules/${engagementRuleId}`,
    )
    return response.data.data
  },

  async simulateRule(
    engagementRuleId: string,
    input: { commentText: string; commenterUsername?: string; externalPostId?: string },
  ): Promise<EngagementSimulation> {
    const response = await apiClient.post<ApiSuccess<EngagementSimulation>>(
      `/engagement/rules/${engagementRuleId}/simulate`,
      input,
    )
    return response.data.data
  },

  // -------------------------------------------------------------------------
  // Fila / eventos
  // -------------------------------------------------------------------------

  async listEvents(options: {
    platform?: EngagementPlatform
    status?: EngagementEventStatus
    limit?: number
  } = {}): Promise<EngagementEvent[]> {
    const params: Record<string, string | number> = {}
    if (options.platform) params['platform'] = options.platform
    if (options.status) params['status'] = options.status
    if (options.limit) params['limit'] = options.limit

    const response = await apiClient.get<ApiSuccess<EngagementEvent[]>>('/engagement/events', {
      ...(Object.keys(params).length > 0 ? { params } : {}),
    })
    return response.data.data
  },

  async approveEvent(engagementEventId: string): Promise<EngagementEvent> {
    const response = await apiClient.post<ApiSuccess<EngagementEvent>>(
      `/engagement/events/${engagementEventId}/approve`,
    )
    return response.data.data
  },

  async rejectEvent(
    engagementEventId: string,
    reason?: string,
  ): Promise<EngagementEvent> {
    const response = await apiClient.post<ApiSuccess<EngagementEvent>>(
      `/engagement/events/${engagementEventId}/reject`,
      reason !== undefined ? { reason } : {},
    )
    return response.data.data
  },

  async getSummary(platform?: EngagementPlatform): Promise<EngagementSummary> {
    const response = await apiClient.get<ApiSuccess<EngagementSummary>>(
      '/engagement/summary',
      { ...(platform ? { params: { platform } } : {}) },
    )
    return response.data.data
  },
}
