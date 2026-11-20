// ============================================================================
// Logs do webhook da Cakto (painel admin) — docs/INTEGRACAO_CAKTO.md §8.3.
// ============================================================================

export type CaktoEventStatus = 'RECEIVED' | 'PROCESSING' | 'PROCESSED' | 'IGNORED' | 'FAILED'

export interface ICaktoEventSummary {
  email: string | null
  productName: string | null
  productId: string | null
  offerId: string | null
  amount: number | null
  orderStatus: string | null
  subscriptionId: string | null
}

export interface ICaktoEventListItem {
  caktoEventId: string
  providerEventKey: string
  event: string
  orderId: string | null
  orderStatus: string | null
  status: CaktoEventStatus
  attempts: number
  failureCount: number
  needsReview: boolean
  error: string | null
  receivedAt: string
  processedAt: string | null
  createdAt: string
  updatedAt: string
  summary: ICaktoEventSummary
}

export interface ICaktoEventDetail extends Omit<ICaktoEventListItem, 'summary'> {
  payload: Record<string, unknown>
  rawPayload: Record<string, unknown> | null
  signatureHash: string | null
  reviewedBy: string | null
  reviewedAt: string | null
}

export interface ICaktoEventListQuery {
  limit?: number
  offset?: number
  status?: CaktoEventStatus | ''
  event?: string
  q?: string
}

export interface ICaktoEventListResponse {
  items: ICaktoEventListItem[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
  /** Retenção automática vigente (0 = expurgo desligado). */
  retentionDays: number
}

export const CAKTO_EVENT_LABELS: Record<string, string> = {
  purchase_approved: 'Compra aprovada',
  purchase_refused: 'Compra recusada',
  refund: 'Estorno',
  refund_requested: 'Estorno solicitado',
  chargeback: 'Chargeback',
  dispute_defense_requested: 'Defesa de disputa',
  purchase_email_failed: 'E-mail da compra falhou',
  checkout_abandonment: 'Checkout abandonado',
  pix_gerado: 'Pix gerado',
  boleto_gerado: 'Boleto gerado',
  picpay_gerado: 'PicPay gerado',
  openfinance_nubank_gerado: 'Open Finance gerado',
  oxxo_gerado: 'OXXO gerado',
  spei_gerado: 'SPEI gerado',
  pse_gerado: 'PSE gerado',
  nequi_gerado: 'Nequi gerado',
  pix_expirado: 'Pix expirado',
  subscription_created: 'Assinatura criada',
  subscription_renewed: 'Assinatura renovada',
  subscription_renewal_refused: 'Renovação recusada',
  subscription_paused: 'Assinatura pausada',
  subscription_resumed: 'Assinatura retomada',
  subscription_late: 'Assinatura atrasada',
  subscription_late_recovered: 'Atraso recuperado',
  subscription_canceled: 'Assinatura cancelada',
}

export const CAKTO_EVENT_OPTIONS = Object.entries(CAKTO_EVENT_LABELS).map(([value, label]) => ({ value, label }))
