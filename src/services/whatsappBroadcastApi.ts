import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IWhatsappBroadcastCreateInput,
  IWhatsappBroadcastCreateResult,
  IWhatsappBroadcastDetail,
  IWhatsappBroadcastList,
  IWhatsappBroadcastPreview,
  IWhatsappBroadcastRecipients,
  WhatsappBroadcastStatus,
} from '../types/whatsappBroadcast.ts'

// ============================================================================
// Comunicado via WhatsApp (admin) — fila com jitter.
// O envio é feito pelo worker da API; aqui só criamos/acompanhamos.
// ============================================================================

export const whatsappBroadcastApi = {
  async preview(input: {
    messageTemplate: string
    targets: 'all' | 'selected'
    selectedUserIds?: string[]
  }): Promise<IWhatsappBroadcastPreview> {
    const response = await apiClient.post<ApiSuccess<IWhatsappBroadcastPreview>>(
      '/admin/whatsapp-broadcasts/preview',
      input,
    )
    return response.data.data
  },

  async recipients(params: { search?: string; page?: number; limit?: number } = {}): Promise<IWhatsappBroadcastRecipients> {
    const response = await apiClient.get<ApiSuccess<IWhatsappBroadcastRecipients>>(
      '/admin/whatsapp-broadcasts/recipients',
      { params },
    )
    return response.data.data
  },

  async create(input: IWhatsappBroadcastCreateInput): Promise<IWhatsappBroadcastCreateResult> {
    const response = await apiClient.post<ApiSuccess<IWhatsappBroadcastCreateResult>>('/admin/whatsapp-broadcasts', input)
    return response.data.data
  },

  async list(params: { page?: number; limit?: number; status?: WhatsappBroadcastStatus } = {}): Promise<IWhatsappBroadcastList> {
    const response = await apiClient.get<ApiSuccess<IWhatsappBroadcastList>>('/admin/whatsapp-broadcasts', { params })
    return response.data.data
  },

  async detail(broadcastId: string, params: { page?: number; limit?: number } = {}): Promise<IWhatsappBroadcastDetail> {
    const response = await apiClient.get<ApiSuccess<IWhatsappBroadcastDetail>>(
      `/admin/whatsapp-broadcasts/${broadcastId}`,
      { params },
    )
    return response.data.data
  },

  async cancel(broadcastId: string): Promise<{ cancelled: number; status: WhatsappBroadcastStatus }> {
    const response = await apiClient.post<ApiSuccess<{ cancelled: number; status: WhatsappBroadcastStatus }>>(
      `/admin/whatsapp-broadcasts/${broadcastId}/cancel`,
    )
    return response.data.data
  },

  async resume(broadcastId: string): Promise<{ rescheduled: number }> {
    const response = await apiClient.post<ApiSuccess<{ rescheduled: number }>>(
      `/admin/whatsapp-broadcasts/${broadcastId}/resume`,
    )
    return response.data.data
  },
}
