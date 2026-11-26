import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IUser, UserLevel, UserStatus } from '../types/user.ts'
import type {
  IAdminBulkResult,
  IAdminCatalogPatch,
  IAdminCatalogProduct,
  IAdminDeactivateResult,
  IAdminExtractorInstance,
  IAdminExtractorService,
  IAdminExtractorServiceInput,
  IAdminScrapeRoute,
  IAdminScrapeRouteCreate,
  IAdminScrapeRouteUpdate,
  IAdminSubscriptionInfo,
  IAdminUserCreate,
  IAdminUserDiagnostics,
  IAdminUserList,
  IAdminUserListParams,
  IAuditLogList,
  IAuditLogParams,
  IPerfectpayEvent,
  IEmailTemplate,
  IDecodoUsage,
  IScrapeProxyUsage,
  IPriceMonitorOverview,
  IPriceMonitorAnomaly,
} from '../types/admin.ts'
import type { IPlatformCatalogEntry, Marketplace } from '../types/marketplace.ts'
import type { IAdminStoreProduct, IAdminStoreProductInput, IAdminStoreProductPatch } from '../types/adminProducts.ts'
import type { IAdminPlan } from '../types/admin.ts'

// --- Monitoramento de envios (ledger global por usuário/dia) ------------------
export interface IAdminSendRow {
  userId: string
  name: string
  email: string
  level: string | null
  planName: string | null
  total: number
  sent: number
  pending: number
  bySource: Record<string, number>
  dailyUserTotal: number
  minSendGapMinutes: number
  groupsPerSend: number
}

export interface IAdminSendList {
  day: string
  page: number
  limit: number
  total: number
  totalPages: number
  items: IAdminSendRow[]
}

export interface IAdminSendHistoryItem {
  id: string
  at: string
  /** Hora em que o anúncio estava programado (null = manual/imediato). */
  scheduledAt: string | null
  /** Hora em que saiu de fato (null = ainda não enviado). */
  sentAt: string | null
  /** Minutos de atraso (PENDING/PROCESSING com a hora já vencida). */
  lateMinutes: number | null
  source: 'manual' | 'scheduled' | 'bulk' | 'automation' | 'autoOffer' | 'unknown'
  status: string
  groupId: string
  groupName: string | null
  productId: string | null
  productTitle: string | null
  offerUrl: string | null
  errorCode: string | null
  errorMessage: string | null
}

export interface IAdminSendHistory {
  from: string
  to: string
  page: number
  limit: number
  total: number
  totalPages: number
  items: IAdminSendHistoryItem[]
}

export interface IAdminSendDetail {
  day: string
  user: { userId: string; name: string; email: string; level: string | null } | null
  counter: {
    total: number
    sent: number
    bySource: Record<string, number>
    sentBySource: Record<string, number>
    lastReservedAt: string | null
    lastSentAt: string | null
  } | null
  gates: Array<{
    groupId: string
    groupName: string | null
    whatsappAccountId: string
    lastSentAt: string | null
    reservedBy: string | null
  }>
}

// ============================================================================
// Admin — rotas /admin/users (exigem ADMIN ativo; validado no servidor).
// O FRONT é só UX: a autorização real é do middleware da API.
// ============================================================================

function buildQuery(params: IAdminUserListParams): string {
  const query = new URLSearchParams()
  if (params.page) query.set('page', String(params.page))
  if (params.limit) query.set('limit', String(params.limit))
  if (params.status) query.set('status', params.status)
  if (params.paymentStatus) query.set('paymentStatus', params.paymentStatus)
  if (params.level) query.set('level', params.level)
  if (params.search) query.set('search', params.search)
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

function byEmail(email: string): string {
  return encodeURIComponent(email)
}

export const adminApi = {
  // Monitor de preços (vigia) — admin-only. Status + anomalias detectadas.
  async getPriceMonitor(
    params: { status?: string; limit?: number; search?: string; sort?: string; dir?: 'asc' | 'desc' } = {},
  ): Promise<IPriceMonitorOverview> {
    const response = await apiClient.get<ApiSuccess<IPriceMonitorOverview>>('/admin/price-monitor', { params })
    return response.data.data
  },

  async resolvePriceAnomaly(anomalyId: string, resolved = true): Promise<IPriceMonitorAnomaly> {
    const response = await apiClient.patch<ApiSuccess<IPriceMonitorAnomaly>>(
      `/admin/price-monitor/${encodeURIComponent(anomalyId)}`,
      { resolved },
    )
    return response.data.data
  },

  // Monitoramento de envios (ledger global) — admin-only.
  async getSendMonitor(params: {
    date?: string
    search?: string
    userId?: string
    onlyWithSends?: boolean
    page?: number
    limit?: number
  } = {}): Promise<IAdminSendList> {
    const response = await apiClient.get<ApiSuccess<IAdminSendList>>('/admin/sends', { params })
    return response.data.data
  },

  async getSendMonitorHistory(
    userId: string,
    params: { from?: string; to?: string; source?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<IAdminSendHistory> {
    const response = await apiClient.get<ApiSuccess<IAdminSendHistory>>(
      `/admin/sends/${encodeURIComponent(userId)}/history`,
      { params },
    )
    return response.data.data
  },

  async getSendMonitorDetail(userId: string, date?: string): Promise<IAdminSendDetail> {
    const response = await apiClient.get<ApiSuccess<IAdminSendDetail>>(
      `/admin/sends/${encodeURIComponent(userId)}`,
      { params: date ? { date } : {} },
    )
    return response.data.data
  },

  async listUsers(params: IAdminUserListParams = {}): Promise<IAdminUserList> {
    const response = await apiClient.get<ApiSuccess<IAdminUserList>>(`/admin/users${buildQuery(params)}`)
    return response.data.data
  },

  // Auditoria (logs) — admin-only. Busca + filtros + paginação.
  async listAuditLogs(params: IAuditLogParams = {}): Promise<IAuditLogList> {
    const query = new URLSearchParams()
    if (params.page) query.set('page', String(params.page))
    if (params.limit) query.set('limit', String(params.limit))
    if (params.scope) query.set('scope', params.scope)
    if (params.action) query.set('action', params.action)
    if (params.severity) query.set('severity', params.severity)
    if (params.search) query.set('search', params.search)
    if (params.userId) query.set('userId', params.userId)
    const serialized = query.toString()
    const response = await apiClient.get<ApiSuccess<IAuditLogList>>(`/admin/audit-logs${serialized ? `?${serialized}` : ''}`)
    return response.data.data
  },

  // PAYLOAD COMPLETO (entrada crua) de um evento PerfectPay — diagnóstico (admin-only).
  async getPerfectpayEvent(perfectpayEventId: string): Promise<IPerfectpayEvent> {
    const response = await apiClient.get<ApiSuccess<{ event: IPerfectpayEvent }>>(
      `/integrations/perfectpay/events/${encodeURIComponent(perfectpayEventId)}`,
    )
    return response.data.data.event
  },

  // E-mails — envio manual por template (admin-only).
  async listEmailTemplates(): Promise<IEmailTemplate[]> {
    const response = await apiClient.get<ApiSuccess<IEmailTemplate[]>>('/emails/catalog')
    return response.data.data
  },

  async sendTemplatedEmail(input: {
    to: string
    templateKey: string
    variables: Record<string, string>
    appendText?: string
  }): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post<{ success: boolean; message: string }>('/emails/send-templated', input)
    return response.data
  },

  async previewEmail(templateKey: string, variables: Record<string, string>, to?: string): Promise<{ html: string }> {
    // `to` no BODY (não na URL): evita PII em logs e resolve nome/email = envio.
    const response = await apiClient.post<ApiSuccess<{ html: string }>>(
      `/emails/preview/${encodeURIComponent(templateKey)}`,
      { variables, ...(to ? { to } : {}) },
    )
    return response.data.data
  },

  async getUser(email: string): Promise<IUser> {
    const response = await apiClient.get<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}`)
    return response.data.data
  },

  async createUser(input: IAdminUserCreate): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>('/admin/users', input)
    return response.data.data
  },

  // Edita perfil (nome/sobrenome/e-mail/senha) — admin.
  async updateUser(
    email: string,
    input: { name?: string; lastName?: string; email?: string; password?: string },
  ): Promise<IUser> {
    const response = await apiClient.put<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}`, input)
    return response.data.data
  },

  async updateLevel(email: string, level: UserLevel, giftDays?: number): Promise<IUser> {
    const response = await apiClient.put<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/level`, {
      level,
      ...(giftDays !== undefined ? { giftDays } : {}),
    })
    return response.data.data
  },

  async updateStatus(email: string, status: UserStatus): Promise<IUser> {
    const response = await apiClient.put<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/status`, { status })
    return response.data.data
  },

  async updatePaymentStatus(email: string, paymentStatus: string): Promise<IUser> {
    const response = await apiClient.put<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/payment-status`, {
      paymentStatus,
    })
    return response.data.data
  },

  async deactivate(email: string): Promise<IAdminDeactivateResult> {
    const response = await apiClient.post<ApiSuccess<IAdminDeactivateResult>>(
      `/admin/users/${byEmail(email)}/deactivate`,
    )
    return response.data.data
  },

  async activate(email: string): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/activate`)
    return response.data.data
  },

  // Ação em MASSA (ativar/desativar vários) — 1 requisição, auditoria única.
  async bulkStatusChange(
    action: 'activate' | 'deactivate',
    emails: string[],
    reason?: string,
  ): Promise<IAdminBulkResult> {
    const response = await apiClient.post<ApiSuccess<IAdminBulkResult>>('/admin/users/bulk', {
      action,
      emails,
      ...(reason ? { reason } : {}),
    })
    return response.data.data
  },

  async cancelSubscription(email: string): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/cancel-subscription`)
    return response.data.data
  },

  async resetToFreePlan(email: string): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>(`/admin/users/${byEmail(email)}/reset-free`)
    return response.data.data
  },

  async getSubscription(email: string): Promise<IAdminSubscriptionInfo> {
    const response = await apiClient.get<ApiSuccess<IAdminSubscriptionInfo>>(`/admin/users/${byEmail(email)}/subscription`)
    return response.data.data
  },

  /** Diagnóstico de disparo (cota, conexão, última execução, log de bloqueios). */
  async getDiagnostics(email: string): Promise<IAdminUserDiagnostics> {
    const response = await apiClient.get<ApiSuccess<IAdminUserDiagnostics>>(
      `/admin/users/${byEmail(email)}/diagnostics`,
    )
    return response.data.data
  },

  // --- Catálogo (planos/produtos) --------------------------------------------

  async listCatalogProducts(): Promise<IAdminCatalogProduct[]> {
    const response = await apiClient.get<ApiSuccess<IAdminCatalogProduct[]>>('/admin/catalog/products')
    return response.data.data
  },

  async syncCatalog(): Promise<{ synced: number }> {
    const response = await apiClient.post<ApiSuccess<{ synced: number }>>('/admin/catalog/products/sync')
    return response.data.data
  },

  async syncCatalogPlans(): Promise<{ synced: number; linked: number }> {
    const response = await apiClient.post<ApiSuccess<{ synced: number; linked: number }>>('/admin/catalog/plans/sync')
    return response.data.data
  },

  async updateCatalogProduct(productCode: string, patch: IAdminCatalogPatch): Promise<IAdminCatalogProduct> {
    const response = await apiClient.patch<ApiSuccess<IAdminCatalogProduct>>(
      `/admin/catalog/products/${encodeURIComponent(productCode)}`,
      patch,
    )
    return response.data.data
  },

  async setCatalogSubscription(productCode: string): Promise<IAdminCatalogProduct> {
    const response = await apiClient.post<ApiSuccess<IAdminCatalogProduct>>(
      `/admin/catalog/products/${encodeURIComponent(productCode)}/subscription`,
    )
    return response.data.data
  },

  async removeCatalogProduct(productCode: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(
      `/admin/catalog/products/${encodeURIComponent(productCode)}`,
    )
    return response.data.data
  },

  // --- Rotas de coleta (WebScrapping dinâmico) --------------------------------

  async listScrapeRoutes(marketplace?: Marketplace): Promise<IAdminScrapeRoute[]> {
    const query = marketplace ? `?marketplace=${encodeURIComponent(marketplace)}` : ''
    const response = await apiClient.get<ApiSuccess<{ routes: IAdminScrapeRoute[] }>>(`/admin/scrape-routes${query}`)
    return response.data.data.routes
  },

  // Criar/editar/verificar RODAM a coleta (até ~30s com o navegador) → timeout maior.
  async createScrapeRoute(input: IAdminScrapeRouteCreate): Promise<IAdminScrapeRoute> {
    const response = await apiClient.post<ApiSuccess<{ route: IAdminScrapeRoute }>>(
      '/admin/scrape-routes',
      input,
      { timeout: 60_000 },
    )
    return response.data.data.route
  },

  async updateScrapeRoute(id: string, patch: IAdminScrapeRouteUpdate): Promise<IAdminScrapeRoute> {
    const response = await apiClient.patch<ApiSuccess<{ route: IAdminScrapeRoute }>>(
      `/admin/scrape-routes/${encodeURIComponent(id)}`,
      patch,
      { timeout: 60_000 },
    )
    return response.data.data.route
  },

  async removeScrapeRoute(id: string): Promise<void> {
    await apiClient.delete<ApiSuccess<{ removed: boolean }>>(`/admin/scrape-routes/${encodeURIComponent(id)}`)
  },

  async checkScrapeRoute(id: string): Promise<IAdminScrapeRoute> {
    const response = await apiClient.post<ApiSuccess<{ route: IAdminScrapeRoute }>>(
      `/admin/scrape-routes/${encodeURIComponent(id)}/check`,
      undefined,
      { timeout: 60_000 },
    )
    return response.data.data.route
  },

  async checkScrapeRoutes(marketplace: Marketplace): Promise<IAdminScrapeRoute[]> {
    const response = await apiClient.post<ApiSuccess<{ routes: IAdminScrapeRoute[] }>>(
      '/admin/scrape-routes/check',
      { marketplace },
      { timeout: 120_000 },
    )
    return response.data.data.routes
  },

  // --- Serviços do pool de extração (admin) ----------------------------------

  async listExtractorServices(): Promise<IAdminExtractorService[]> {
    const response = await apiClient.get<ApiSuccess<{ services: IAdminExtractorService[] }>>('/admin/ai-extractor/services')
    return response.data.data.services
  },

  async createExtractorService(input: IAdminExtractorServiceInput): Promise<IAdminExtractorService> {
    const response = await apiClient.post<ApiSuccess<{ service: IAdminExtractorService }>>(
      '/admin/ai-extractor/services',
      input,
    )
    return response.data.data.service
  },

  async updateExtractorService(
    serviceId: string,
    patch: Partial<IAdminExtractorServiceInput>,
  ): Promise<IAdminExtractorService> {
    const response = await apiClient.put<ApiSuccess<{ service: IAdminExtractorService }>>(
      `/admin/ai-extractor/services/${encodeURIComponent(serviceId)}`,
      patch,
    )
    return response.data.data.service
  },

  async removeExtractorService(serviceId: string): Promise<void> {
    await apiClient.delete<ApiSuccess<{ ok: boolean }>>(
      `/admin/ai-extractor/services/${encodeURIComponent(serviceId)}`,
    )
  },

  async listExtractorInstances(): Promise<IAdminExtractorInstance[]> {
    const response = await apiClient.get<ApiSuccess<{ instances: IAdminExtractorInstance[] }>>(
      '/admin/ai-extractor/instances',
    )
    return response.data.data.instances
  },

  // --- Catálogo de plataformas (visibilidade + ordem) -------------------------

  async platformCatalog(): Promise<IPlatformCatalogEntry[]> {
    const response = await apiClient.get<ApiSuccess<{ platforms: IPlatformCatalogEntry[] }>>('/admin/platforms')
    return response.data.data.platforms
  },

  async setPlatformActive(marketplace: Marketplace, active: boolean): Promise<IPlatformCatalogEntry> {
    const response = await apiClient.patch<ApiSuccess<{ platform: IPlatformCatalogEntry }>>(
      `/admin/platforms/${encodeURIComponent(marketplace)}`,
      { active },
    )
    return response.data.data.platform
  },

  async reorderPlatforms(order: Marketplace[]): Promise<IPlatformCatalogEntry[]> {
    const response = await apiClient.post<ApiSuccess<{ platforms: IPlatformCatalogEntry[] }>>(
      '/admin/platforms/reorder',
      { order },
    )
    return response.data.data.platforms
  },

  // --- Uso do proxy de coleta -------------------------------------------------

  async scrapeProxyUsage(days = 30): Promise<IScrapeProxyUsage> {
    const response = await apiClient.get<ApiSuccess<IScrapeProxyUsage>>(`/admin/scrape-proxy/usage?days=${days}`)
    return response.data.data
  },

  async scrapeProxyDecodo(days = 30): Promise<IDecodoUsage | null> {
    const response = await apiClient.get<ApiSuccess<{ decodo: IDecodoUsage | null }>>(
      `/admin/scrape-proxy/decodo?days=${days}`,
    )
    return response.data.data.decodo
  },

  // --- Produtos da Loja (gestão completa) ------------------------------------

  async listStoreProducts(): Promise<IAdminStoreProduct[]> {
    const response = await apiClient.get<ApiSuccess<IAdminStoreProduct[]>>('/admin/store-products')
    return response.data.data
  },

  async createStoreProduct(input: IAdminStoreProductInput): Promise<IAdminStoreProduct> {
    const response = await apiClient.post<ApiSuccess<IAdminStoreProduct>>('/admin/store-products', input)
    return response.data.data
  },

  async updateStoreProduct(productCode: string, patch: IAdminStoreProductPatch): Promise<IAdminStoreProduct> {
    const response = await apiClient.patch<ApiSuccess<IAdminStoreProduct>>(
      `/admin/store-products/${encodeURIComponent(productCode)}`,
      patch,
    )
    return response.data.data
  },

  async toggleStoreProduct(productCode: string): Promise<IAdminStoreProduct> {
    const response = await apiClient.patch<ApiSuccess<IAdminStoreProduct>>(
      `/admin/store-products/${encodeURIComponent(productCode)}/toggle`,
    )
    return response.data.data
  },

  async deleteStoreProduct(productCode: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(
      `/admin/store-products/${encodeURIComponent(productCode)}`,
    )
    return response.data.data
  },

  // --- Mapeamento de planos com PerfectPay ---

  async setPlanPerfectPayMapping(
    planId: string,
    perfectpayProductId: string | null,
    perfectpayPlanCode: string | null,
  ): Promise<IAdminPlan> {
    const response = await apiClient.patch<ApiSuccess<IAdminPlan>>(
      `/admin/plans/${encodeURIComponent(planId)}/perfectpay-mapping`,
      { perfectpayProductId, perfectpayPlanCode },
    )
    return response.data.data
  },

  async clearPlanPerfectPayMapping(planId: string): Promise<IAdminPlan> {
    const response = await apiClient.delete<ApiSuccess<IAdminPlan>>(
      `/admin/plans/${encodeURIComponent(planId)}/perfectpay-mapping`,
    )
    return response.data.data
  },
}
