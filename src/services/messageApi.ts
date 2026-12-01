import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPaginated } from '../types/marketplace.ts'
import type { TemplateRotation } from '../types/autoOffer.ts'
import type {
  IBatchSummary,
  IMessageTargetPreview,
  IMessageTemplate,
  IMessageView,
  ISendMessageInput,
  IScheduleMessageInput,
  ITemplateCreate,
  MessageStatus,
  SendFormat,
} from '../types/message.ts'

export const templateApi = {
  async getAll(): Promise<IMessageTemplate[]> {
    const response = await apiClient.get<ApiSuccess<IMessageTemplate[]>>('/templates')
    return response.data.data
  },

  async create(data: ITemplateCreate): Promise<IMessageTemplate> {
    const response = await apiClient.post<ApiSuccess<IMessageTemplate>>('/templates', data)
    return response.data.data
  },

  async update(templateId: string, data: Partial<ITemplateCreate>): Promise<IMessageTemplate> {
    const response = await apiClient.patch<ApiSuccess<IMessageTemplate>>(`/templates/${templateId}`, data)
    return response.data.data
  },

  async duplicate(templateId: string): Promise<IMessageTemplate> {
    const response = await apiClient.post<ApiSuccess<IMessageTemplate>>(`/templates/${templateId}/duplicate`)
    return response.data.data
  },

  async remove(templateId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/templates/${templateId}`)
    return response.data.data
  },

  // Só o dono: libera/oculta o template para a comunidade
  async setVisibility(templateId: string, isPublic: boolean): Promise<IMessageTemplate> {
    const response = await apiClient.patch<ApiSuccess<IMessageTemplate>>(`/templates/${templateId}/visibility`, { isPublic })
    return response.data.data
  },
}

export const messageApi = {
  async preview(input: {
    templateId?: string
    productId?: string
    content?: string
    customValues?: Record<string, string>
    couponId?: string | null
    couponOnly?: boolean
  }): Promise<{ content: string }> {
    const response = await apiClient.post<ApiSuccess<{ content: string }>>('/messages/preview', input)
    return response.data.data
  },

  // Elegibilidade dos destinatários (cota/throttle) — sem reservar.
  async previewTargets(input: ISendMessageInput): Promise<IMessageTargetPreview> {
    const response = await apiClient.post<ApiSuccess<IMessageTargetPreview>>('/messages/preview-targets', input)
    return response.data.data
  },

  async send(input: ISendMessageInput): Promise<IMessageView> {
    const response = await apiClient.post<ApiSuccess<IMessageView>>('/messages/send', input)
    return response.data.data
  },

  async schedule(input: IScheduleMessageInput): Promise<IMessageView> {
    const response = await apiClient.post<ApiSuccess<IMessageView>>('/messages/schedule', input)
    return response.data.data
  },

  async dispatchBatch(input: {
    whatsappAccountId: string
    templateId?: string
    templateIds?: string[]
    templateRotation?: TemplateRotation
    sendFormat?: SendFormat
    productIds: string[]
    groupIds?: string[]
    toAllActiveGroups?: boolean
    mentionAll?: boolean
    postToGroupStatus?: boolean
    withoutCoupons?: boolean
    mode: 'now' | 'scheduled' | 'random'
    scheduledAt?: string
    staggerSeconds?: number
    day?: string
    seed?: string
    windowStart?: number
    windowFrom?: string
    windowTo?: string
  }): Promise<{
    batchId: string
    mode: string
    messages: IMessageView[]
    failed: Array<{ productId: string; message: string }>
  }> {
    const response = await apiClient.post<
      ApiSuccess<{ batchId: string; mode: string; messages: IMessageView[]; failed: Array<{ productId: string; message: string }> }>
    >('/messages/batch', input, { timeout: 180_000 })
    return response.data.data
  },

  // Prévia do lote (dry-run): horários previstos sem persistir. No modo aleatório
  // devolve a `seed` — repasse-a no dispatchBatch para manter os mesmos horários.
  async previewBatch(input: {
    whatsappAccountId: string
    templateId?: string
    templateIds?: string[]
    templateRotation?: TemplateRotation
    sendFormat?: SendFormat
    productIds: string[]
    groupIds?: string[]
    toAllActiveGroups?: boolean
    mentionAll?: boolean
    postToGroupStatus?: boolean
    withoutCoupons?: boolean
    mode: 'now' | 'scheduled' | 'random'
    scheduledAt?: string
    staggerSeconds?: number
    day?: string
    seed?: string
    windowStart?: number
    windowFrom?: string
    windowTo?: string
  }): Promise<{
    mode: string
    seed: string | null
    windowStart: number | null
    times: Array<{ productId: string; scheduledAt: string }>
  }> {
    const response = await apiClient.post<
      ApiSuccess<{
        mode: string
        seed: string | null
        windowStart: number | null
        times: Array<{ productId: string; scheduledAt: string }>
      }>
    >('/messages/batch/preview', input, { timeout: 90_000 })
    return response.data.data
  },

  async list(options?: { status?: MessageStatus; page?: number; limit?: number }): Promise<IPaginated<IMessageView>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IMessageView>>>('/messages', { params: { ...options } })
    return response.data.data
  },
}

export const scheduleApi = {
  async list(): Promise<IPaginated<IMessageView>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IMessageView>>>('/schedules')
    return response.data.data
  },

  async cancel(messageId: string): Promise<IMessageView> {
    const response = await apiClient.post<ApiSuccess<IMessageView>>(`/schedules/${messageId}/cancel`)
    return response.data.data
  },

  async cancelMany(messageIds: string[]): Promise<{ cancelled: number }> {
    const response = await apiClient.post<ApiSuccess<{ cancelled: number }>>('/schedules/cancel', { messageIds })
    return response.data.data
  },

  async cancelAll(): Promise<{ cancelled: number }> {
    const response = await apiClient.post<ApiSuccess<{ cancelled: number }>>('/schedules/cancel-all')
    return response.data.data
  },

  async retry(messageId: string): Promise<IMessageView> {
    const response = await apiClient.post<ApiSuccess<IMessageView>>(`/schedules/${messageId}/retry`)
    return response.data.data
  },
}

export const batchApi = {
  async list(limit = 20): Promise<{ batches: IBatchSummary[] }> {
    const response = await apiClient.get<ApiSuccess<{ batches: IBatchSummary[] }>>('/messages/batches', {
      params: { limit },
    })
    return response.data.data
  },

  async cancel(batchId: string): Promise<{ batchId: string; cancelled: number }> {
    const response = await apiClient.post<ApiSuccess<{ batchId: string; cancelled: number }>>(
      `/messages/batches/${batchId}/cancel`,
    )
    return response.data.data
  },
}
