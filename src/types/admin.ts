// Espelha API/src/modules/admin-users (rotas /admin/users) e /admin (auditoria)

import type { IUser, UserLevel, UserStatus } from './user.ts'
import type { Marketplace } from './marketplace.ts'

export interface IPaginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface IAdminUserListParams {
  page?: number
  limit?: number
  status?: UserStatus
  paymentStatus?: string
  level?: string
  search?: string
}

export type IAdminUserList = IPaginated<IUser>

// Criação de usuário pelo painel admin (POST /admin/users). Sem `level` = sem plano.
export interface IAdminUserCreate {
  name: string
  lastName: string
  email: string
  password: string
  level?: UserLevel
  status?: UserStatus
  /** Dias de acesso quando `level` = 'gift' (plano interno com prazo). */
  giftDays?: number
}

export interface IAdminSubscriptionInfo {
  hasSubscription: boolean
  plan: string | null
  planNickname: UserLevel | null
  status: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  daysRemaining: number | null
}

export interface IAdminDeactivateResult {
  user: IUser
  tokensRevoked: boolean
}

// Resultado de ação em lote (ativar/desativar vários usuários).
export interface IAdminBulkResult {
  summary: { requested: number; ok: number; failed: number }
  results: Array<{ email: string; ok: boolean; code?: string; message?: string }>
}

// --- Catálogo (planos/produtos da PerfectPay) -------------------------------

export interface IAdminCatalogProduct {
  productCode: string
  name: string | null
  planCode: string | null
  kind: string
  planNickname: string | null
  amountCents: number
  extraWhatsappNumbers: number
  active: boolean
  manualOverride: boolean
  isSubscription: boolean
  short: string | null
  description: string | null
  resource: string | null
  platform: string | null
  originalPriceCents: number | null
  discountPercent: number | null
  billing: string | null
  coverUrl: string | null
  included: string[]
  checkoutUrl: string | null
}

// --- Planos internos (admin) -------------------------------------------------

export interface IAdminPlan {
  planId: string
  name: string
  nickname: string
  description: string | null
  active: boolean
  isSubscription: boolean
  priceCents: number
  currency: string
  interval: 'month' | 'year'
  checkoutUrl: string | null
  perfectpayProductId: string | null
  perfectpayPlanCode: string | null
  limits: {
    segments: number
    whatsappConnections: number
    telegramConnections: number
    automations: number
    sendingGroups: number
    monitoringGroups: number
    aiMessagesPerDay: number
    dailyPerGroup: number
    messagesPerHour: number
  }
  features: string[]
  highlight: boolean
  order: number
}

export interface IAdminCatalogPatch {
  name?: string | null
  planCode?: string | null
  planNickname?: string | null
  kind?: string
  amountCents?: number
  extraWhatsappNumbers?: number
  active?: boolean
  billing?: string | null
  short?: string | null
  description?: string | null
  resource?: string | null
  platform?: string | null
  coverUrl?: string | null
  checkoutUrl?: string | null
  included?: string[]
}

// --- Rotas de coleta (WebScrapping dinâmico) --------------------------------
// Espelha API/src/modules/scrape-routes + src/enums/scrapeRoutes.ts.

export type ScrapeRouteStatus = 'UNCHECKED' | 'OK' | 'EMPTY' | 'BLOCKED' | 'ERROR'

export interface IAdminScrapeRoute {
  scrapeRouteId: string
  marketplace: Marketplace
  url: string
  label: string
  active: boolean
  position: number
  status: ScrapeRouteStatus
  offerCount: number | null
  lastError: string | null
  lastCheckedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface IAdminScrapeRouteCreate {
  marketplace: Marketplace
  url: string
  label?: string
  active?: boolean
}

export interface IAdminScrapeRouteUpdate {
  url?: string
  label?: string
  active?: boolean
}

// --- Uso do proxy de coleta -------------------------------------------------

export interface IScrapeProxyUsageDay {
  day: string
  bytes: number
  requests: number
}

export interface IScrapeProxyUsageMarketplace {
  marketplace: Marketplace
  bytes: number
  requests: number
}

export interface IScrapeProxyUsage {
  days: IScrapeProxyUsageDay[]
  marketplaces: IScrapeProxyUsageMarketplace[]
  totals: { bytes: number; requests: number }
}

// Uso REAL da Decodo (Public API /statistics/traffic).
export interface IDecodoUsageDay {
  key: string
  requests: number
  bytes: number
}

export interface IDecodoUsage {
  totals: { requests: number; unsuccessfulRequests: number | null; bytes: number; spendUsd: number }
  days: IDecodoUsageDay[]
  ratePerGb: number
}


// --- Auditoria (logs) --------------------------------------------------------
export interface IAuditLog {
  auditLogId: string
  scope: string
  action: string
  severity: string
  userId: string | null
  actor: string | null
  before: unknown
  after: unknown
  metadata: unknown
  ip: string | null
  userAgent: string | null
  createdAt: string
}

export interface IAuditLogList {
  items: IAuditLog[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface IAuditLogParams {
  page?: number
  limit?: number
  scope?: string
  action?: string
  severity?: string
  search?: string
  userId?: string
}

// Evento cru da PerfectPay — PAYLOAD COMPLETO de entrada (diagnóstico, admin-only).
export interface IPerfectpayEvent {
  perfectpayEventId: string
  providerEventKey: string
  code: string | null
  saleStatusEnum: number | null
  saleStatusDetail: string | null
  status: string
  error?: string | null
  failureCount?: number
  needsReview?: boolean
  attempts?: number
  // `payload` = allowlist; `rawPayload` = corpo cru do postback SEM `token` (contém PII).
  payload: unknown
  rawPayload: unknown
  createdAt: string
  updatedAt?: string
}

// --- E-mails (envio manual por templates) -----------------------------------
export interface IEmailTemplate {
  key: string
  subject: string
  vars: string[]
  /** Variáveis que o SISTEMA preenche sozinho no envio (nome, e-mail, link…). */
  autoVars?: string[]
}

// --- Laboratório de IA (adjudicação) — admin-only ---------------------------

export type AiAdjMode = 'off' | 'shadow' | 'assist' | 'on'

export interface IAiExtractorModel {
  id: string
  provider: string
  modelVersion?: string
  contextSize?: number
  ready?: boolean
  [key: string]: unknown
}

export interface IAiExtractorStats {
  day: string
  total: number
  llm: number
  heuristic: number
  fallback: number
  modelCalls: number
  avgLatencyMs: number
  validationFailures: number
}

export interface IAiExtractorStatus {
  /** Modo efetivo do cliente na API (kill switch lido por request). */
  apiMode: AiAdjMode
  /** `override` = trocado no painel; `env` = AI_ADJ_MODE do processo. */
  apiModeSource: 'env' | 'override'
  health: { status: string; mode: string }
  ready: { ready: boolean; modelId: string | null; provider: string | null } | null
  models: IAiExtractorModel[]
  stats: IAiExtractorStats | null
}

export interface IAiExtractorConfig {
  configId: string
  enabled: boolean
  mode: AiAdjMode
  provider: 'openai-compatible' | 'fake'
  baseUrl: string
  model: string
  hasApiKey: boolean
  apiKeyHint: string | null
  temperature: number
  maxTokens: number
  timeoutMs: number
  structuredOutput: 'json_schema' | 'json_object' | 'none'
  version: number
  updatedByUserId: string | null
  updatedAt: string | null
  lastTestAt: string | null
  lastTestOk: boolean | null
  lastTestMessage: string | null
}

export type IAiExtractorConfigInput = Partial<{
  enabled: boolean
  mode: AiAdjMode
  provider: IAiExtractorConfig['provider']
  baseUrl: string
  model: string
  apiKey: string
  clearApiKey: boolean
  temperature: number
  maxTokens: number
  timeoutMs: number
  structuredOutput: IAiExtractorConfig['structuredOutput']
}>

export interface IAiExtractorConfigTestResult {
  ok: boolean
  message: string
  results: Array<{ target: string; ok: boolean; status?: number; message: string; latencyMs: number }>
}

export interface IAiExtractorModelsResult {
  models: string[]
  source: string
}

export interface IAiAdjudicationResult {  packVersion: string
  packHash: string
  mode: string
  modelId: string | null
  modelVersion: string | null
  promptVersion: string
  latencyMs: number
  fallbackReason: string | null
  decisions: Array<Record<string, unknown>>
  rejected: Array<Record<string, unknown>>
}
