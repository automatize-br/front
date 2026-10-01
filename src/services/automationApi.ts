import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IAutomationExecution,
  IAutomationGroupConfig,
  IAutomationRule,
  IAutomationRulePatch,
} from '../types/automation.ts'

// ============================================================================
// Automação (Fase 5) — regra singleton, ciclo auditado e Grupo de Automação.
// ============================================================================

export const automationApi = {
  // ---- MÚLTIPLAS automações (F5) ----

  async listRules(): Promise<IAutomationRule[]> {
    const response = await apiClient.get<ApiSuccess<{ automations: IAutomationRule[] }>>('/automations')
    return response.data.data.automations
  },

  async createRule(patch: IAutomationRulePatch): Promise<IAutomationRule> {
    const response = await apiClient.post<ApiSuccess<{ automation: IAutomationRule }>>('/automations', patch)
    return response.data.data.automation
  },

  async updateRuleById(id: string, patch: IAutomationRulePatch): Promise<IAutomationRule> {
    const response = await apiClient.patch<ApiSuccess<{ automation: IAutomationRule }>>(`/automations/${id}`, patch)
    return response.data.data.automation
  },

  async deleteRuleById(id: string): Promise<void> {
    await apiClient.delete(`/automations/${id}`)
  },

  async getRule(): Promise<{ rule: IAutomationRule; executions: IAutomationExecution[] }> {
    const response = await apiClient.get<ApiSuccess<{ rule: IAutomationRule; executions: IAutomationExecution[] }>>(
      '/automation',
    )
    return response.data.data
  },

  async saveRule(patch: IAutomationRulePatch): Promise<IAutomationRule> {
    const response = await apiClient.patch<ApiSuccess<IAutomationRule>>('/automation', patch)
    return response.data.data
  },

  async testRun(): Promise<IAutomationExecution> {
    const response = await apiClient.post<ApiSuccess<IAutomationExecution>>('/automation/test')
    return response.data.data
  },

  async pause(): Promise<IAutomationRule> {
    const response = await apiClient.post<ApiSuccess<IAutomationRule>>('/automation/pause')
    return response.data.data
  },

  async resume(): Promise<IAutomationRule> {
    const response = await apiClient.post<ApiSuccess<IAutomationRule>>('/automation/resume')
    return response.data.data
  },

  async getGroupConfig(): Promise<{ config: IAutomationGroupConfig | null }> {
    const response = await apiClient.get<ApiSuccess<{ config: IAutomationGroupConfig | null }>>('/automation/group')
    return response.data.data
  },

  async setGroupConfig(payload: {
    whatsappAccountId: string
    groupId: string
    active?: boolean
  }): Promise<IAutomationGroupConfig> {
    const response = await apiClient.put<ApiSuccess<IAutomationGroupConfig>>('/automation/group', payload)
    return response.data.data
  },

  async removeGroupConfig(): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>('/automation/group')
    return response.data.data
  },
}
