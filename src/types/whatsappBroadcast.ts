// ============================================================================
// Comunicado via WhatsApp (admin) — tipos compartilhados com a API.
// A mensagem sai do número da VUPIA (remetente) para o telefone do usuário.
// ============================================================================

export type WhatsappBroadcastStatus = 'DRAFT' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'
export type WhatsappBroadcastTargets = 'all' | 'selected'
export type WhatsappBroadcastItemStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED' | 'CANCELLED'

export interface IWhatsappBroadcastStats {
  total: number
  sent: number
  failed: number
  skipped: number
  pending: number
}

export interface IWhatsappBroadcast {
  broadcastId: string
  title: string | null
  messageTemplate: string
  imageUrl: string | null
  targets: WhatsappBroadcastTargets
  selectedUserIds: string[]
  delayMinMs: number
  delayMaxMs: number
  windowStartHour: number | null
  windowEndHour: number | null
  status: WhatsappBroadcastStatus
  pauseReason: string | null
  createdBy: string
  stats: IWhatsappBroadcastStats
  consecutiveFailures: number
  lastSentAt: string | null
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface IWhatsappBroadcastItem {
  itemId: string
  broadcastId: string
  userId: string
  whatsappAccountId: string | null
  /** Telefone já MASCARADO pela API. */
  phoneNumber: string | null
  name: string | null
  email: string | null
  position: number
  scheduledAt: string
  status: WhatsappBroadcastItemStatus
  attempts: number
  providerMessageId: string | null
  errorMessage: string | null
  sentAt: string | null
}

export interface IWhatsappBroadcastPreview {
  recipients: number
  skipped: number
  sample: { name: string | null; email: string | null; message: string } | null
}

export interface IWhatsappBroadcastCreateInput {
  title?: string | null
  messageTemplate: string
  imageUrl?: string | null
  targets: WhatsappBroadcastTargets
  selectedUserIds?: string[]
  delayMinMs?: number
  delayMaxMs?: number
  /** `undefined` = janela padrão 6h–20h na API; `null` = 24h. */
  windowStartHour?: number | null
  windowEndHour?: number | null
}

export interface IWhatsappBroadcastCreateResult {
  broadcastId: string
  recipients: number
  skipped: number
  firstSendAt: string
  lastSendAt: string | null
}

export interface IWhatsappBroadcastList {
  items: IWhatsappBroadcast[]
  total: number
  page: number
  limit: number
  pages: number
}

export interface IWhatsappBroadcastDetail {
  broadcast: IWhatsappBroadcast
  items: IWhatsappBroadcastItem[]
  page: number
  limit: number
  total: number
}

export interface IWhatsappBroadcastRecipient {
  userId: string
  name: string
  email: string
  /** 'A' = ativo · 'D' = desativado */
  status: string
  /** Já MASCARADO pela API. */
  phone: string | null
  whatsappStatus: 'CONNECTED' | 'DISCONNECTED' | 'NONE'
  eligible: boolean
  reason: string | null
}

export interface IWhatsappBroadcastRecipients {
  items: IWhatsappBroadcastRecipient[]
  total: number
  page: number
  limit: number
  pages: number
  senderReady: boolean
  /** Conta remetente da Vupia (null quando não configurada). */
  sender: { whatsappAccountId: string; instanceName: string; phone: string | null } | null
}
