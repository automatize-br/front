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

// --- Serviços do pool de extração (admin) -----------------------------------
// `url` é o DNS canônico do worker; o status em tempo real vem de instâncias.
export interface IAdminExtractorService {
  serviceId: string
  name: string
  url: string
  keyEnv: string
  enabled: boolean
  notes: string
  createdAt?: string
  updatedAt?: string
}

export interface IAdminExtractorServiceInput {
  url: string
  name?: string
  keyEnv?: string
  enabled?: boolean
  notes?: string
}

export interface IAdminExtractorInstance {
  workerId: string | null
  dns: string
  host: string
  desiredStatus: 'auto' | 'online' | 'draining' | 'offline'
  observedStatus: 'unknown' | 'online' | 'offline' | 'draining'
  capacity: number
  use: number
  reserved: number
  reportedInflight: number
  activeJobs: number
  saturated: boolean
  offersContractVersion: string
  capabilities: string[]
  lastHeartbeatAt: string | null
  lastSeenAt: string | null
}

// --- Monitor de preços (vigia de preço implausível) ---------------------------
export interface IPriceMonitorAnomaly {
  anomalyId: string
  kind: 'product' | 'scheduled-message' | string
  /** Flag para validação: "Produto Criado" | "Disparo Agendado". */
  kindLabel: string
  refId: string
  marketplace: string | null
  marketplaceLabel: string
  title: string
  currentPrice: number
  originalPrice: number
  ratio: number
  userId: string | null
  userEmail: string | null
  /** Ex.: "Mercado Livre: Produto Criado, Usuario: ana@exemplo.com". */
  message: string
  status: 'OPEN' | 'RESOLVED' | string
  occurrences: number
  detectedAt: string
  resolvedAt: string | null
}

export interface IPriceMonitorRun {
  runAt: string
  productsChecked: number
  messagesChecked: number
  anomalyCount: number
  ok: boolean
}

export interface IPriceMonitorOverview {
  status: {
    lastRunAt: string | null
    windowStart: string | null
    windowEnd: string | null
    productsChecked: number
    messagesChecked: number
    anomaliesFound: number
    intervalMinutes: number
    enabled: boolean
  }
  summary: {
    open: number
    resolved: number
    last24h: number
    last7d: number
    runs24h: number
    runsOk24h: number
  }
  /** Histórico das últimas execuções (FIFO: mais antiga → mais recente). */
  runs: IPriceMonitorRun[]
  items: IPriceMonitorAnomaly[]
}

// --- Diagnóstico de disparo por usuário (admin, somente leitura) -------------
export type DiagnosticSeverity = 'ok' | 'info' | 'warn' | 'error'

export interface IAdminUserDiagnostics {
  generatedAt: string
  user: {
    userId: string
    name: string
    lastName: string
    email: string
    level: string
    status: string
    paymentStatus: string | null
    createdAt: string
    mustChangePassword: boolean
  }
  subscription: { provider: string; status: string; planType: string; currentPeriodEnd: string | null } | null
  limits: { dailyPerGroup: number; perHour: number; minGapMinutes: number; dailyUserTotal: number; groupsPerSend: number }
  canDispatch: boolean
  verdict: { code: string; severity: DiagnosticSeverity; title: string; message: string; nextAt: string | null }
  accounts: Array<{ whatsappAccountId: string; name: string; provider: string; status: string }>
  automations: Array<{
    autoOfferId: string
    name: string
    enabled: boolean
    window: string
    interval: string
    dailyPerGroup: number | null
    groupCount: number
    nextRunAt: string | null
    lastRunAt: string | null
    lastExecution: { at: string; status: string; scheduledCount: number; code: string | null; message: string | null } | null
  }>
  quota: {
    day: string
    userTotal: { total: number; sent: number; limit: number }
    hourly: { used: number; limit: number }
    groups: Array<{
      groupId: string
      name: string
      status: string
      offers: number
      automation: number
      used: number
      limit: number
      remaining: number
      lastSentAt: string | null
      nextEligibleAt: string | null
    }>
  }
  last24h: {
    offers: Record<string, number>
    scheduledMessages: Record<string, number>
    sendErrors: Array<{ code: string; message: string; total: number }>
    lastSentAt: string | null
  }
  recentExecutions: Array<{
    at: string
    autoOfferId: string
    status: string
    scheduledCount: number
    code: string | null
    message: string | null
  }>
  healthEvents: Array<{
    at: string
    code: string
    message: string | null
    scope: string
    autoOfferId: string | null
    count: number
    firstAt: string
  }>
  password: { mustChangePassword: boolean; hasResetCode: boolean; resetExpiresAt: string | null; resetAttempts: number }
  recentEmails: Array<{ at: string; action: string; template: string | null; to: string | null; response: string | null }>
  recentAlerts: Array<{ at: string; action: string; detail: string }>
}
