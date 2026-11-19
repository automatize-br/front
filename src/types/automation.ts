import type { Marketplace } from './marketplace.ts'

// ============================================================================
// Automação (Fase 5) — espelha API/src/types/automation.ts (visão pública:
// sem version/deletedAt). Distribuição sempre com os 5 marketplaces.
// ============================================================================

export type MarketplaceDistribution = Record<Marketplace, number>

export type AutomationOrigin = 'singleton' | 'multi'
export type OfferSelectionMode = 'recent' | 'weighted' | 'filters'
export type OfferOrderBy = 'commission_value' | 'commission_rate' | 'lowest_price' | 'discount'

export interface IOfferFilters {
  marketplaces?: Marketplace[]
  segmentIds?: string[]
  minPrice?: number
  maxPrice?: number
  minCommissionPercent?: number
  minCommissionValue?: number
  minDiscount?: number
}

export interface IOfferSelection {
  mode: OfferSelectionMode
  offerIds?: string[]
  orderBy?: OfferOrderBy
  excludedOfferIds?: string[]
  filters?: IOfferFilters
}

export interface IAutomationSchedule {
  daysOfWeek?: string[]
  dailyPerGroup?: number
  startDate?: string | null
  endDate?: string | null
  // Carência por produto×grupo (dias). null/ausente = padrão (6h).
  avoidRepeatDays?: 1 | 7 | 30 | null
}

export const AUTOMATION_EXECUTION_STATUSES = ['RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED', 'SKIPPED'] as const
export type AutomationExecutionStatus = (typeof AUTOMATION_EXECUTION_STATUSES)[number]

export interface IAutomationRule {
  automationRuleId: string
  userId: string
  name: string
  enabled: boolean
  origin: AutomationOrigin
  timezone: string
  startTime: string // HH:MM
  endTime: string // HH:MM
  minIntervalMinutes: number
  maxIntervalMinutes: number
  minProductsPerExecution: number
  maxProductsPerExecution: number
  marketplaceDistribution: MarketplaceDistribution
  offerSelection: IOfferSelection | null
  schedule: IAutomationSchedule | null
  templateId: string | null
  useAi: boolean
  segmentId: string | null
  whatsappAccountId: string | null
  groupIds: string[]
  nextExecutionAt: string | null
  lastExecutedAt: string | null
  /**
   * Resumo da ÚLTIMA execução (API `GET /automations`). Existe para o usuário
   * entender "por que não está disparando" sem abrir o suporte.
   */
  lastExecution?: IAutomationLastExecution | null
  /** Grupos compartilhados com as Ofertas Automáticas (disputam o piso de 10 min). */
  groupOverlap?: IAutomationGroupOverlap | null
  createdAt: string
  updatedAt: string
}

export interface IAutomationLastExecution {
  status: AutomationExecutionStatus
  errorCode: string | null
  errorMessage: string | null
  at: string
  scheduledCount: number
}

export interface IAutomationGroupOverlap {
  sharedGroups: number
  autoOfferGroups: number
}

export interface IAutomationExecution {
  executionId: string
  userId: string
  automationRuleId: string
  testRun: boolean
  startedAt: string
  finishedAt: string | null
  status: AutomationExecutionStatus
  selectedProductIds: string[]
  selectedGroupIds: string[]
  scheduledCount: number
  scheduledMessageIds: string[]
  intervalMinutes: number[]
  error: { code: string; message: string } | null
  createdAt: string
}

export interface IAutomationGroupConfig {
  automationGroupId: string
  userId: string
  whatsappAccountId: string
  groupId: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type IAutomationRulePatch = Partial<
  Pick<
    IAutomationRule,
    | 'name'
    | 'enabled'
    | 'timezone'
    | 'startTime'
    | 'endTime'
    | 'minIntervalMinutes'
    | 'maxIntervalMinutes'
    | 'minProductsPerExecution'
    | 'maxProductsPerExecution'
    | 'marketplaceDistribution'
    | 'offerSelection'
    | 'schedule'
    | 'templateId'
    | 'useAi'
    | 'whatsappAccountId'
    | 'groupIds'
  >
>
