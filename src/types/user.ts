// Espelha API/src/types/user.ts (resposta pública — sem password/_id/campos de reset)

// 'none' = sem plano (estado do cadastro até a assinatura ser aprovada)
/**
 * Nível do usuário = NOME do plano (texto livre em slug, criado no admin).
 * Os valores conhecidos abaixo servem só de referência/autocomplete.
 */
export type UserLevel = string
export type UserStatus = 'A' | 'D'
export type SyncStatus = 'synced' | 'pending' | 'conflict'

// Espelha API/src/types/user.ts — subdocumentos do perfil (Fase 1)
export interface IUserCompany {
  name: string | null
  cnpj: string | null
}

export interface IUserAddress {
  cep: string | null
  street: string | null
  number: string | null
  district: string | null
  city: string | null
  state: string | null
}

export interface IUser {
  userId: string
  name: string
  lastName: string
  email: string
  emailVerified?: boolean
  phone: string | null
  cpfCnpj: string | null
  company: IUserCompany | null
  address: IUserAddress | null
  level: UserLevel
  occupation: string | null
  idStripeClient: string | null
  idStripePlan: string | null
  currentPeriodEnd: string | null
  organizationId: string | null
  status: UserStatus
  paymentStatus: string | null
  mustChangePassword?: boolean
  giftExpiresAt: string | null
  version: number
  deletedAt: string | null
  syncStatus: SyncStatus | null
  createdAt: string
  updatedAt: string
}

export interface ILoginPayload {
  email: string
  password: string
}

export interface IRegisterPayload {
  name: string
  lastName: string
  email: string
  password: string
  phone?: string
}

export interface ILoginResponse {
  user: IUser
  accessToken: string
  refreshToken: string
}

export interface ITokenPair {
  accessToken: string
  refreshToken: string
}

// Espelha API/src/constants/planLimits.ts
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
  dailyUserTotal: number
  minSendGapMinutes: number
  groupsPerSend: number
}

export interface IPlanLimitsResponse {
  level: UserLevel | null
  limits: IPlanLimits
  /** Plataformas efetivas do plano (plano ∩ catálogo ativo). */
  marketplaces?: string[]
  /** Recursos efetivos do plano (ausente = incluído). */
  features?: { polls: boolean; memberAnalytics: boolean; metrics: boolean; copyOffer?: boolean }
  /** Números adicionais comprados (serviços desbloqueados) */
  extraWhatsappConnections?: number
  /** Limite EFETIVO de números = plano + extras (0 sem assinatura ativa) */
  effectiveWhatsappConnections?: number
  /** Uso de hoje do ledger global (todas as origens). */
  usage?: {
    day: string
    /** Próximo reset da cota (meia-noite no fuso da plataforma, ISO). */
    resetAt: string
    sendsToday: number
    sentToday: number
    bySource: Record<string, number>
    dailyUserTotal: number
    remaining: number | null
  }
  /** Catálogo de planos vendáveis (mensal) com o piso de intervalo de cada um. */
  intervalPlans?: Array<{
    name: string
    nickname: string
    priceCents: number
    minSendGapMinutes: number
  }>
  /** Regras efetivas de envio (para exibir na UI sem hardcode). */
  rules?: Array<{
    key:
      | 'dailyUserTotal'
      | 'minSendGapMinutes'
      | 'groupsPerSend'
      | 'dailyPerGroup'
      | 'messagesPerHour'
      | 'segments'
      | 'whatsappConnections'
      | 'telegramConnections'
      | 'automations'
      | 'sendingGroups'
      | 'monitoringGroups'
      | 'aiMessagesPerDay'
      | 'searchBudget'
      | 'activeAutomations'
    label: string
    unit?: string
    value?: number
    limit: number
    used: number | null
    remaining: number | null
    source?: 'plan' | 'default' | 'legacy'
    appliesTo?: string
    description?: string
  }>
}
