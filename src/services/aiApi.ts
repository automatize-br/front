import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IAiConfigSave, IAiConfigView, IAiTestResult, ITemplateImproveResult } from '../types/ai.ts'

// ============================================================================
// IA (Fase 5) — config por usuário + teste de conexão. A chave nunca volta
// real: só SECRET_MASK (reenviar a máscara preserva o valor no servidor).
// ============================================================================

export const aiApi = {
  async getConfig(): Promise<{ config: IAiConfigView | null; systemAvailable: boolean }> {
    const response = await apiClient.get<ApiSuccess<{ config: IAiConfigView | null; systemAvailable: boolean }>>(
      '/ai-config',
    )
    return response.data.data
  },

  async saveConfig(payload: IAiConfigSave): Promise<IAiConfigView> {
    const response = await apiClient.put<ApiSuccess<IAiConfigView>>('/ai-config', payload)
    return response.data.data
  },

  async removeConfig(): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>('/ai-config')
    return response.data.data
  },

  async testConnection(): Promise<IAiTestResult> {
    const response = await apiClient.post<ApiSuccess<IAiTestResult>>('/ai-config/test')
    return response.data.data
  },

  async improveTemplate(templateId: string, content?: string): Promise<ITemplateImproveResult> {
    const response = await apiClient.post<ApiSuccess<ITemplateImproveResult>>(`/templates/${templateId}/improve`, {
      ...(content !== undefined ? { content } : {}),
    })
    return response.data.data
  },
}
