// Espelha API/src/types/whatsapp.ts e API/src/types/group.ts

import type { Marketplace } from './marketplace.ts'

export type WhatsappAccountStatus = 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR' | 'EXPIRED'

export interface WhatsAppCapabilities {
  supportsGroups: boolean
  supportsGroupMessages: boolean
  supportsMedia: boolean
  supportsScheduling: boolean
}

export interface IWhatsappAccountView {
  whatsappAccountId: string
  instanceName: string
  provider: string
  displayName: string | null
  phoneNumber: string | null
  status: WhatsappAccountStatus
  capabilities: WhatsAppCapabilities
  qrImageUrl?: string | null
  groupsCount: number
  lastConnectedAt: string | null
  lastSyncAt: string | null
}

export type GroupStatus = 'ACTIVE' | 'INACTIVE' | 'ERROR'

export interface IGroupMonitoringConfig {
  marketplaces: Marketplace[]
  requiredKeywords: string[]
  blockedKeywords: string[]
  repeatWindowHours: number
  templateId: string | null
  includeCoupon: boolean
  autoOfferId: string | null
  autoOfferName: string | null
  lastCapturedAt: string | null
}

export interface IGroupMonitoringConfigInput {
  marketplaces: Marketplace[]
  requiredKeywords: string[]
  blockedKeywords: string[]
  repeatWindowHours: number
  templateId: string | null
  includeCoupon: boolean
  autoOfferId: string | null
}

export interface IGroupView {
  groupId: string
  name: string
  externalGroupId: string
  participantCount: number
  status: GroupStatus
  sendOffers: boolean
  segmentId: string | null
  whatsappAccountId: string
  accountName: string
  monitoringEnabled: boolean
  monitoringConfig: IGroupMonitoringConfig | null
  communityName?: string | null
  isCommunityAnnouncement?: boolean
}

export interface IGroupStats {
  totalGroups: number
  sendingActive: number
  sendingLimit: number
  monitoredActive: number
  monitoredLimit: number
}

export interface IGroupFilters {
  page?: number
  limit?: number
  search?: string
  whatsappAccountId?: string
  sendOffers?: boolean
  status?: GroupStatus
  monitoring?: 'active' | 'inactive'
}
