// ============================================================================
// Contratos do módulo Redes Sociais (espelham a API).
// Cada plataforma é independente: status, entitlement, contas e cobrança
// separados por (userId, platform).
// ============================================================================

export const SOCIAL_PLATFORMS = ['instagram', 'tiktok', 'tiktok_shop', 'facebook'] as const
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]

export type SocialEntitlementStatus =
  | 'NONE'
  | 'PENDING'
  | 'TRIAL'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'REVOKED'

export interface SocialPlatformStatus {
  platform: SocialPlatform
  label: string
  enabled: boolean
  providerConfigured: boolean
  entitlementStatus: SocialEntitlementStatus | string
  actions: string[]
  accounts: number
}

export interface SocialStatus {
  enabled: boolean
  provider: string
  entitlementEnforcement: boolean
  platforms: SocialPlatformStatus[]
  agency: SocialAgencyStatus
}

// ============================================================================
// Programa de Agência (override de 10%)
// ============================================================================

export type SocialAgencyPlatform = 'tiktok' | 'tiktok_shop' | 'facebook'

export interface SocialAgencyStatus {
  enabled: boolean
  feePercent: number
  platforms: Array<{
    platform: SocialAgencyPlatform
    label: string
    enabled: boolean
  }>
}

export interface SocialAgencyLink {
  agencyLinkId: string
  platform: SocialAgencyPlatform
  handle: string
  feePercent: number
  status: 'PENDING' | 'ACTIVE' | 'REJECTED' | 'REVOKED' | 'SUSPENDED' | string
  contractVersion: string
  contractAcceptedAt: string | null
  termsUrl: string
  approvedAt: string | null
  rejectedReason: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface SocialAgencyEarningsTotal {
  grossCommissionCents: number
  agencyFeeCents: number
  creatorNetCents: number
  count: number
}

export interface SocialAgencyEarnings {
  total: SocialAgencyEarningsTotal
  byPlatform: Array<SocialAgencyEarningsTotal & { platform: SocialAgencyPlatform }>
}

export interface SocialAgencyOverview {
  enabled: boolean
  feePercent: number
  termsUrl: string
  contractVersion: string
  platforms: Array<{
    platform: SocialAgencyPlatform
    label: string
    enabled: boolean
  }>
  links: SocialAgencyLink[]
  earnings: SocialAgencyEarnings
}

export interface SocialAccount {
  socialAccountId: string
  platform: SocialPlatform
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

export interface SocialOAuthStart {
  authUrl: string
  expiresAt: string
  redirectUri: string
  provider: string
  platform: SocialPlatform
}

export interface SocialOAuthCallback {
  ticket: string
  platform: SocialPlatform
  provider: string
  expiresAt: string
}
