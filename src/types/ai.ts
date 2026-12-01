// ============================================================================
// IA (Fase 5) — espelha API/src/modules/ai (config por usuário, chave sempre
// mascarada na resposta; reenviar a máscara preserva o valor armazenado).
// ============================================================================

export const AI_PROVIDERS = ['openai', 'groq', 'openrouter', 'custom'] as const
export type AiProviderName = (typeof AI_PROVIDERS)[number]

export const AI_PROVIDER_LABELS: Record<AiProviderName, string> = {
  openai: 'OpenAI',
  groq: 'Groq',
  openrouter: 'OpenRouter',
  custom: 'Custom (compatível OpenAI)',
}

export interface IAiConfigView {
  aiConfigId: string
  provider: AiProviderName
  apiKeyMasked: string | null
  baseUrl: string | null
  model: string
  active: boolean
  lastTestAt: string | null
  usingSystemFallback: boolean
}

export interface IAiConfigSave {
  provider: AiProviderName
  apiKey?: string
  baseUrl?: string | null
  model: string
  active?: boolean
}

export interface IAiTestResult {
  ok: boolean
  provider: string
  model: string
  scope: 'user' | 'system'
}

export interface ITemplateImproveResult {
  original: string
  improved: string
  provider: string
  model: string
}
