import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPaginated } from '../types/marketplace.ts'
import type {
  IGroupFilters,
  IGroupMonitoringConfigInput,
  IGroupStats,
  IGroupView,
  IWhatsappAccountView,
} from '../types/whatsapp.ts'
import type { IMonitorCapturePage, IMonitorCaptureQuery } from '../types/monitorCapture.ts'

export const whatsappApi = {
  async listAccounts(): Promise<IWhatsappAccountView[]> {
    const response = await apiClient.get<ApiSuccess<IWhatsappAccountView[]>>('/whatsapp/accounts')
    return response.data.data
  },

  async createAccount(
    instanceName: string,
    displayName?: string,
    // Opcionais (provedores não oficiais): token de uma instância JÁ existente
    // (modo adoção) e host específico (multi-servidor).
    options?: { instanceToken?: string; baseUrl?: string },
  ): Promise<IWhatsappAccountView> {
    const response = await apiClient.post<ApiSuccess<IWhatsappAccountView>>('/whatsapp/accounts', {
      instanceName,
      ...(displayName ? { displayName } : {}),
      ...(options?.instanceToken ? { instanceToken: options.instanceToken } : {}),
      ...(options?.baseUrl ? { baseUrl: options.baseUrl } : {}),
    })
    return response.data.data
  },

  async connect(whatsappAccountId: string): Promise<IWhatsappAccountView> {
    const response = await apiClient.post<ApiSuccess<IWhatsappAccountView>>(
      `/whatsapp/accounts/${whatsappAccountId}/connect`,
    )
    return response.data.data
  },

  async disconnect(whatsappAccountId: string): Promise<IWhatsappAccountView> {
    const response = await apiClient.post<ApiSuccess<IWhatsappAccountView>>(
      `/whatsapp/accounts/${whatsappAccountId}/disconnect`,
    )
    return response.data.data
  },

  async sync(whatsappAccountId: string): Promise<{ created: number; updated: number; total: number }> {
    const response = await apiClient.post<ApiSuccess<{ created: number; updated: number; total: number }>>(
      `/whatsapp/accounts/${whatsappAccountId}/sync`,
      {},
      { timeout: 60_000 },
    )
    return response.data.data
  },

  async remove(whatsappAccountId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/whatsapp/accounts/${whatsappAccountId}`)
    return response.data.data
  },
}

export const groupApi = {
  async list(filters?: IGroupFilters): Promise<IPaginated<IGroupView>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IGroupView>>>('/groups', { params: { ...filters } })
    return response.data.data
  },

  async stats(): Promise<IGroupStats> {
    const response = await apiClient.get<ApiSuccess<IGroupStats>>('/groups/stats')
    return response.data.data
  },

  async setSendOffers(groupId: string, sendOffers: boolean): Promise<IGroupView> {
    const response = await apiClient.patch<ApiSuccess<IGroupView>>(`/groups/${groupId}`, { sendOffers })
    return response.data.data
  },

  async setMonitoring(groupId: string, enabled: boolean): Promise<IGroupView> {
    const response = await apiClient.patch<ApiSuccess<IGroupView>>(`/monitoring-groups/${groupId}`, { enabled })
    return response.data.data
  },

  async saveMonitoringConfig(groupId: string, input: IGroupMonitoringConfigInput): Promise<IGroupView> {
    const response = await apiClient.put<ApiSuccess<IGroupView>>(`/monitoring-groups/${groupId}/config`, input)
    return response.data.data
  },

  async listCaptures(query: IMonitorCaptureQuery): Promise<IMonitorCapturePage> {
    const response = await apiClient.get<ApiSuccess<IMonitorCapturePage>>('/monitoring-groups/captures', {
      params: { ...query },
    })
    return response.data.data
  },
}
