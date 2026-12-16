// Espelha API/src/types/telegram.ts e API/src/types/plan.ts (limites de envio).

export type TelegramAccountStatus = 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR'
export type TelegramGroupStatus = 'ACTIVE' | 'INACTIVE' | 'REMOVED'
export type TelegramChatType = 'private' | 'group' | 'supergroup' | 'channel'
export type TelegramParseMode = 'HTML' | 'MarkdownV2'

export interface ITelegramAccountView {
  telegramAccountId: string
  botId: string
  botUsername: string
  displayName: string | null
  provider: string
  status: TelegramAccountStatus
  groupsCount: number
  webhookRegistered: boolean
  lastWebhookAt: string | null
  lastSyncedAt: string | null
  createdAt: string | null
}

export interface ITelegramGroupView {
  telegramGroupId: string
  telegramAccountId: string
  accountName: string
  botUsername: string
  externalChatId: string
  chatType: TelegramChatType
  title: string
  username: string | null
  memberCount: number
  botIsAdmin: boolean | null
  status: TelegramGroupStatus
  sendOffers: boolean
  segmentId: string | null
  missedSyncCount: number
  createdAt: string | null
}

export interface TelegramGuardLimits {
  dailyPerGroup: number
  perHour: number
  minGapMinutes?: number
  dailyUserTotal?: number
  groupsPerSend?: number
}

export interface ITelegramContext {
  enabled: boolean
  adminOnly: boolean
  provider: string
  publicWebhookBaseUrl: string
  rulesDocUrl: string
  telegramConnectionsLimit: number
  limits: TelegramGuardLimits
  platforms: string[]
  accountsCount: number
}

export interface ITelegramUsage {
  day: string
  hourStart: string
  limits: TelegramGuardLimits
  throttleCountThisHour: number
  userTotalToday: number
  chats: Array<{
    telegramGroupId: string
    externalChatId: string
    title: string
    countToday: number
  }>
}

export interface ITelegramPreview {
  limits: TelegramGuardLimits
  eligibleGroups: Array<{ telegramGroupId: string; externalChatId: string; title: string }>
  blockedGroups: Array<{ telegramGroupId: string; externalChatId: string; title: string; reason: string }>
  throttled: boolean
}

export interface ITelegramSendGroupResult {
  telegramGroupId: string
  externalChatId: string
  title: string
  status: 'SENT' | 'FAILED' | 'BLOCKED'
  providerMessageId: string | null
  reason?: string
  errorCode?: string
  errorMessage?: string
}

export interface ITelegramSendResult {
  sent: number
  failed: number
  blocked: number
  groups: ITelegramSendGroupResult[]
}

export interface TelegramSendRequest {
  telegramAccountId: string
  groupIds: string[]
  text: string
  parseMode?: TelegramParseMode
  imageUrl?: string | null
  disableLinkPreview?: boolean
  disableNotification?: boolean
  marketplace?: string | null
}
