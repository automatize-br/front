// Espelha API/src/types/plan.ts (planos provider-agnostic — billing mockado)

import type { UserLevel } from './user.ts'

export interface IPlanLimits {
  segments: number
  whatsappConnections: number
  telegramConnections: number
  automations: number
  sendingGroups: number
  monitoringGroups: number
  aiMessagesPerDay: number
  dailyPerGroup: number
  messagesPerHour: number
  /** Teto global de envios/dia do usuário (0 = sem teto). */
  dailyUserTotal?: number
  /** Piso entre envios automáticos do grupo (min). Mínimo 30. */
  minSendGapMinutes?: number
  /** Máximo de grupos por envio (0 = todos os ativos). */
  groupsPerSend?: number
  /** Teto diário de capturas do Mercado Livre pela extensão (2 por vez). */
  mlCapturesPerDay?: number
  /** Plataformas incluídas no plano (vazio/ausente = todas as ativas). */
  marketplaces?: string[]
  /** Recursos inclusos (ausente = incluído; false bloqueia). */
  pollsEnabled?: boolean
  memberAnalyticsEnabled?: boolean
  metricsEnabled?: boolean
  /** Copiador de Ofertas (grupos monitorados). */
  copyOfferEnabled?: boolean
}

export type PlanInterval = 'month' | 'year'

export interface IPlan {
  planId: string
  name: string
  nickname: UserLevel
  description: string | null
  active: boolean
  isSubscription: boolean
  priceCents: number
  currency: string
  interval: PlanInterval
  checkoutUrl: string | null
  limits: IPlanLimits
  features: string[]
  highlight: boolean
  order: number
  externalProductId: string | null
  externalPriceId: string | null
  perfectpayProductId: string | null
  perfectpayPlanCode: string | null
  createdAt: string
  updatedAt: string
}

/** Payload de criação de plano (ADMIN) — espelha API/src/types/plan.ts. */
export interface IPlanCreatePayload {
  name: string
  nickname: UserLevel
  description?: string | null
  priceCents: number
  interval: PlanInterval
  checkoutUrl?: string | null
  highlight?: boolean
  limits: IPlanLimits
  features?: string[]
  order?: number
}

export interface ISubscriptionView {
  subscriptionId: string | null
  provider: string
  planName: string | null
  planNickname: UserLevel | null
  planDescription: string | null
  planFeatures: string[]
  limits: IPlanLimits | null
  status: string | null
  priceCents: number | null
  currency: string
  interval: PlanInterval
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  providerCancelUrl?: string | null
  canceledAt: string | null
  daysRemaining: number | null
  paymentMethod: string | null
}

export interface IPaymentHistoryItem {
  date: string | null
  planName: string | null
  priceCents: number | null
  status: string | null
  invoiceUrl: string | null
}

export interface IMySubscription {
  subscription: ISubscriptionView
  history: IPaymentHistoryItem[]
  /** Números adicionais comprados (serviços desbloqueados) */
  extraWhatsappConnections?: number
  /** Limite EFETIVO de números = plano + extras (0 sem assinatura ativa) */
  effectiveWhatsappConnections?: number
}

// Rótulos dos níveis/planos (planos vendidos: Básico · Lite · Pro)
// Payload de edição de plano (admin). Espelha API IPlanUpdate.
export interface IPlanUpdatePayload {
  name?: string
  nickname?: string
  description?: string | null
  active?: boolean
  priceCents?: number
  interval?: 'month' | 'year'
  checkoutUrl?: string | null
  limits?: IPlanLimits
  features?: string[]
  highlight?: boolean
}

// Link de checkout da ASSINATURA da plataforma (produto marcado no catálogo).
export interface IPlanCheckout {
  checkoutUrl: string | null
  productCode: string | null
  name: string | null
  active: boolean
  planNickname: string | null
}

export const PLAN_LABELS: Record<string, string> = {
  none: 'Sem plano',
  basic: 'Básico',
  lite: 'Lite',
  pro: 'Pro',
  'pro-anual': 'Pro Anual',
  assinatura: 'Assinatura',
  essencial: 'Essencial',
  business: 'Business',
  businessmax: 'Business Max',
  admin: 'Admin',
  gift: 'Gift',
  // Catálogo 18/11/2026 (página oficial #oferta)
  plus: 'Plus',
  prime: 'Prime',
  ultra: 'Ultra',
  'plus-anual': 'Plus - Anual',
  'prime-anual': 'Prime - Anual',
  'ultra-anual': 'Ultra - Anual',
}

/** Níveis CONHECIDOS (sugestão no admin — o nível é texto livre). */
export const KNOWN_LEVELS: UserLevel[] = [
  'plus',
  'prime',
  'ultra',
  'plus-anual',
  'prime-anual',
  'ultra-anual',
  'essencial',
  'pro',
  'business',
  'businessmax',
  'basic',
  'lite',
  'assinatura',
  'none',
  'admin',
  'gift',
]

/** Rótulo do nível: nome bonito quando conhecido, senão o próprio valor. */
export function planLabel(level: string | null | undefined): string {
  const value = String(level ?? '').trim()
  if (!value) return '—'
  return PLAN_LABELS[value] ?? value
}

/** Usuário sem plano ativo? (recebeu 'none' no cadastro ou após cancelamento) */
export function isPlanLess(level: UserLevel | null | undefined): boolean {
  return !level || level === 'none'
}
