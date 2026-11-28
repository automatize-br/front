// ============================================================================
// Contratos do add-on ENGAJAMENTO (espelham a API).
//
// Produto INDEPENDENTE de Redes Sociais: comentário → resposta pública e/ou
// DM. Conta, entitlement, regras, fila e métricas são próprios por
// (userId, platform); nada aqui é compartilhado com `social`.
// ============================================================================

export const ENGAGEMENT_PLATFORMS = [
  'instagram',
  'threads',
  'facebook',
  'tiktok',
  'tiktok_shop',
] as const
export type EngagementPlatform = (typeof ENGAGEMENT_PLATFORMS)[number]

export type EngagementEntitlementStatus =
  | 'NONE'
  | 'PENDING'
  | 'TRIAL'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'REVOKED'

export interface EngagementCapabilities {
  publicReply: boolean
  privateReply: boolean
}

export interface EngagementPlatformStatus {
  platform: EngagementPlatform
  label: string
  enabled: boolean
  providerConfigured: boolean
  capabilities: EngagementCapabilities
  entitlementStatus: EngagementEntitlementStatus | string
  actions: string[]
  accounts: number
}

export interface EngagementStatus {
  enabled: boolean
  provider: string
  entitlementEnforcement: boolean
  platforms: EngagementPlatformStatus[]
}

export interface EngagementAccount {
  engagementAccountId: string
  platform: EngagementPlatform
  provider: string
  externalAccountId: string
  displayName: string
  username: string
  status: string
  tokenExpiresAt: string | null
  lastRefreshAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface EngagementOAuthStart {
  authUrl: string
  expiresAt: string
  redirectUri: string
  provider: string
  platform: EngagementPlatform
}

// ---------------------------------------------------------------------------
// Regras
// ---------------------------------------------------------------------------

export type EngagementRuleStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED'
export type EngagementTriggerMode = 'ANY_COMMENT' | 'KEYWORDS'
export type EngagementMatchMode = 'CONTAINS' | 'EXACT' | 'WORD'
export type EngagementReplyMode = 'AUTO' | 'APPROVAL'

export interface EngagementRule {
  engagementRuleId: string
  platform: EngagementPlatform
  engagementAccountId: string
  externalAccountId: string
  name: string
  status: EngagementRuleStatus
  externalPostId: string | null
  triggerMode: EngagementTriggerMode
  keywords: string[]
  matchMode: EngagementMatchMode
  caseSensitive: boolean
  publicReplyTemplate: string
  privateReplyTemplate: string
  replyMode: EngagementReplyMode
  cooldownSeconds: number
  dailyLimit: number
  optOutKeywords: string[]
  priority: number
  lastTriggeredAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface EngagementRuleInput {
  platform: EngagementPlatform
  engagementAccountId: string
  name: string
  externalPostId?: string | null
  triggerMode: EngagementTriggerMode
  keywords?: string[]
  matchMode?: EngagementMatchMode
  caseSensitive?: boolean
  publicReplyTemplate?: string
  privateReplyTemplate?: string
  replyMode?: EngagementReplyMode
  cooldownSeconds?: number
  dailyLimit?: number
  optOutKeywords?: string[]
  priority?: number
}

export type EngagementRuleUpdate = Partial<Omit<EngagementRuleInput, 'platform' | 'engagementAccountId'>> & {
  status?: 'ACTIVE' | 'PAUSED'
}

// ---------------------------------------------------------------------------
// Eventos / fila
// ---------------------------------------------------------------------------

export type EngagementEventStatus =
  | 'RECEIVED'
  | 'SKIPPED'
  | 'QUEUED_APPROVAL'
  | 'PROCESSING'
  | 'PUBLIC_REPLIED'
  | 'DM_SENT'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED'
  | 'REJECTED'
  | 'OPT_OUT'

export interface EngagementEvent {
  engagementEventId: string
  platform: EngagementPlatform
  engagementRuleId: string | null
  externalCommentId: string
  externalPostId: string | null
  commenterUsername: string
  commentText: string
  status: EngagementEventStatus
  skipReason: string | null
  matchedKeyword: string | null
  publicReplyText: string
  privateReplyText: string
  publicReplyExternalId: string | null
  privateReplyExternalId: string | null
  attempts: number
  lastError: unknown
  approvedAt: string | null
  rejectedAt: string | null
  rejectReason: string | null
  processedAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface EngagementSummary {
  platform: EngagementPlatform | 'all'
  totals: Record<string, number>
  last24h: Record<string, number>
  rulesActive: number
  queuePending: number
}

export interface EngagementSimulation {
  matched: boolean
  matchedKeyword: string | null
  publicReplyText: string
  privateReplyText: string
  wouldQueue: boolean
}
