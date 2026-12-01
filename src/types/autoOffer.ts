import type { CategoryTreeNode, Marketplace } from './marketplace.ts'
import type { SendFormat } from './message.ts'

// ============================================================================
// Ofertas Automáticas (Beta) — espelha API/src/types/autoOffer.ts (visão pública).
// Comissões omitidas: critérios = desconto e menor preço.
// ============================================================================

export const OFFER_CRITERIA = ['discount', 'lowest_price', 'commission'] as const
export type OfferCriterion = (typeof OFFER_CRITERIA)[number]
export const OFFER_CRITERIA_LABELS: Record<OfferCriterion, string> = {
  discount: 'Maior desconto',
  lowest_price: 'Menor preço',
  commission: 'Maior comissão',
}

export const AUTO_OFFER_WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type AutoOfferWeekday = (typeof AUTO_OFFER_WEEKDAYS)[number]
export const AUTO_OFFER_WEEKDAY_LABELS: Record<AutoOfferWeekday, string> = {
  mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb', sun: 'Dom',
}

export type AutoOfferExecutionStatus = 'RUNNING' | 'COMPLETED' | 'PARTIAL' | 'FAILED' | 'SKIPPED'

export const TEMPLATE_ROTATIONS = ['sequence', 'random'] as const
export type TemplateRotation = (typeof TEMPLATE_ROTATIONS)[number]

export interface IAutoOfferCategories {
  canonical?: string[]
  curated?: string[]
}

export interface IAutoOfferSchedule {
  startDate: string | null
  endDate: string | null
  daysOfWeek: string[]
  windowStart: string
  windowEnd: string
  minIntervalMinutes: number
  maxIntervalMinutes: number
  dailyPerGroup: number | null
}

export interface IAutoOffer {
  autoOfferId: string
  userId: string
  name: string
  enabled: boolean
  categories: IAutoOfferCategories
  marketplaces: Marketplace[]
  /** Ofertas — e nichos DIFERENTES — por rodada. */
  offersPerCategory: number
  /** @deprecated Ignorado pela API: o rodízio de nichos distintos é sempre aplicado. */
  oneCategoryPerCycle: boolean
  criterion: OfferCriterion
  repeatDays: number
  whatsappAccountId: string
  groupIds: string[]
  mentionAll: boolean
  postToGroupStatus: boolean
  templateId: string | null
  templateIds: string[]
  templateRotation: TemplateRotation
  sendFormat: SendFormat
  timezone: string
  schedule: IAutoOfferSchedule
  runningSince: string | null
  nextRunAt: string | null
  lastRunAt: string | null
  runNowRequestedAt: string | null
  runNowRequestId: string | null
  createdAt: string
  updatedAt: string
}

export interface IAutoOfferExecution {
  executionId: string
  autoOfferId: string
  testRun: boolean
  startedAt: string
  finishedAt: string | null
  status: AutoOfferExecutionStatus
  selectedProductIds: string[]
  selectedGroupIds: string[]
  scheduledCount: number
  scheduledMessageIds: string[]
  error: { code: string; message: string } | null
  createdAt: string
}

export interface IAutoOfferFound {
  key: string
  marketplace: Marketplace
  externalProductId: string | null
  title: string
  currentPrice: number | null
  originalPrice: number | null
  discountPercentage: number | null
  commissionPercent: number | null
  commissionValue: number | null
  image: string | null
  permalink: string | null
  affiliateUrl: string | null
  categories: string[]
}

export interface IAutoOfferCapabilities {
  marketplaces: Marketplace[]
  categories: { canonical: string[]; curated: string[]; tree?: CategoryTreeNode[] }
  maxActive: number
  /** Teto de categorias por automação (a UI trava a seleção neste número). */
  limits?: { maxCategories: number }
  activeCount: number
  searchBudget: { remaining: number; limit: number; used?: number; resetAt?: string }
}

/** Item da listagem — com o resumo da ÚLTIMA execução (visibilidade na UI). */
export interface IAutoOfferListItem extends IAutoOffer {
  lastExecution: Pick<IAutoOfferExecution, 'status' | 'scheduledCount' | 'startedAt' | 'error'> | null
  /** Fila REAL: quantas mensagens ainda vão sair (SCHEDULED). */
  pendingCount: number
  /** Horário do próximo envio da fila (null = nada pendente). */
  nextSendAt: string | null
}

export interface IAutoOfferCreate {
  name: string
  categories: IAutoOfferCategories
  marketplaces?: Marketplace[]
  offersPerCategory?: number
  /** @deprecated Ignorado: o rodízio de nichos distintos é sempre aplicado. */
  oneCategoryPerCycle?: boolean
  criterion?: OfferCriterion
  repeatDays?: number
  whatsappAccountId: string
  groupIds?: string[]
  mentionAll?: boolean
  postToGroupStatus?: boolean
  templateId?: string | null
  templateIds?: string[]
  templateRotation?: TemplateRotation
  sendFormat?: SendFormat
  timezone?: string
  schedule: IAutoOfferSchedule
  enabled?: boolean
}
