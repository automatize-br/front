import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  ITelegramAccountView,
  ITelegramContext,
  ITelegramGroupView,
  ITelegramPreview,
  ITelegramSendResult,
  ITelegramUsage,
  TelegramSendRequest,
} from '../types/telegram.ts'

// ============================================================================
// Telegram (Fase 1 admin-only) — cliente da API /api/v1/telegram.
// ============================================================================

export interface RegisterTelegramGroupInput {
  telegramAccountId: string
  chatId: string
}

export const telegramApi = {
  async context(): Promise<ITelegramContext> {
    const response = await apiClient.get<ApiSuccess<ITelegramContext>>('/telegram/context')
    return response.data.data
  },

  async listAccounts(): Promise<ITelegramAccountView[]> {
    const response = await apiClient.get<ApiSuccess<ITelegramAccountView[]>>('/telegram/accounts')
    return response.data.data
  },

  async createAccount(input: { token: string; displayName?: string }): Promise<ITelegramAccountView> {
    const response = await apiClient.post<ApiSuccess<ITelegramAccountView>>('/telegram/accounts', {
      token: input.token,
      ...(input.displayName?.trim() ? { displayName: input.displayName.trim() } : {}),
    })
    return response.data.data
  },

  async deleteAccount(telegramAccountId: string): Promise<{ deleted: boolean }> {
    const response = await apiClient.delete<ApiSuccess<{ deleted: boolean }>>(
      `/telegram/accounts/${telegramAccountId}`,
    )
    return response.data.data
  },

  async registerWebhook(
    telegramAccountId: string,
  ): Promise<{ account: ITelegramAccountView; url: string }> {
    const response = await apiClient.post<ApiSuccess<{ account: ITelegramAccountView; url: string }>>(
      `/telegram/accounts/${telegramAccountId}/register-webhook`,
      {},
    )
    return response.data.data
  },

  async usage(telegramAccountId: string): Promise<ITelegramUsage> {
    const response = await apiClient.get<ApiSuccess<ITelegramUsage>>(
      `/telegram/accounts/${telegramAccountId}/usage`,
    )
    return response.data.data
  },

  async listGroups(telegramAccountId?: string | null): Promise<ITelegramGroupView[]> {
    const response = await apiClient.get<ApiSuccess<ITelegramGroupView[]>>('/telegram/groups', {
      ...(telegramAccountId ? { params: { telegramAccountId } } : {}),
    })
    return response.data.data
  },

  async registerGroup(input: RegisterTelegramGroupInput): Promise<ITelegramGroupView> {
    const response = await apiClient.post<ApiSuccess<ITelegramGroupView>>('/telegram/groups/register', input)
    return response.data.data
  },

  async updateGroup(
    telegramGroupId: string,
    patch: { sendOffers?: boolean; segmentId?: string | null },
  ): Promise<ITelegramGroupView> {
    const response = await apiClient.patch<ApiSuccess<ITelegramGroupView>>(
      `/telegram/groups/${telegramGroupId}`,
      patch,
    )
    return response.data.data
  },

  async syncGroups(
    telegramAccountId: string,
  ): Promise<{ total: number; updated: number; missing: number }> {
    const response = await apiClient.post<ApiSuccess<{ total: number; updated: number; missing: number }>>(
      '/telegram/groups/sync',
      { telegramAccountId },
      { timeout: 60_000 },
    )
    return response.data.data
  },

  async preview(input: { telegramAccountId: string; groupIds: string[] }): Promise<ITelegramPreview> {
    const response = await apiClient.post<ApiSuccess<ITelegramPreview>>('/telegram/preview', input)
    return response.data.data
  },

  async send(input: TelegramSendRequest): Promise<ITelegramSendResult> {
    const response = await apiClient.post<ApiSuccess<ITelegramSendResult>>('/telegram/send', input)
    return response.data.data
  },
}
