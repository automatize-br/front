// Espelha API/src/types/template.ts e API/src/types/message.ts

import type { Marketplace } from './marketplace.ts'

export const TEMPLATE_VARIABLES = [
  { name: 'product.name', label: 'Nome do Produto', token: '{{product.name}}' },
  { name: 'product.originalPrice', label: 'Preço Original', token: '{{product.originalPrice}}' },
  { name: 'product.currentPrice', label: 'Preço com Desconto', token: '{{product.currentPrice}}' },
  { name: 'product.discountPercentage', label: 'Percentual de Desconto', token: '{{product.discountPercentage}}' },
  { name: 'product.affiliateUrl', label: 'Link do Produto', token: '{{product.affiliateUrl}}' },
  { name: 'product.shortUrl', label: 'Link Curto da Loja', token: '{{product.shortUrl}}' },
  { name: 'product.coupon', label: 'Cupom', token: '{{product.coupon}}' },
  { name: 'product.couponBenefit', label: 'Benefício do Cupom', token: '{{product.couponBenefit}}' },
  { name: 'product.couponPrice', label: 'Preço com Cupom', token: '{{product.couponPrice}}' },
  { name: 'product.couponUrl', label: 'Link do Cupom', token: '{{product.couponUrl}}' },
  { name: 'cta_ia', label: 'CTA dinâmica', token: '{{cta_ia}}' },
] as const

export interface IMessageTemplate {
  templateId: string
  name: string
  marketplace: Marketplace | null
  content: string
  useAi: boolean
  active: boolean
  // Padrão da plataforma (visível a todos, imutável — só duplicar)
  isSystem: boolean
  // Liberado pelo dono para a comunidade (todos leem/duplicam)
  isPublic: boolean
  // O requisitante é o dono (habilita editar/excluir/publicar)
  isOwner: boolean
  createdAt: string
  updatedAt: string
}

export interface ITemplateCreate {
  name: string
  content: string
  marketplace?: Marketplace | null
  useAi?: boolean
  active?: boolean
  isPublic?: boolean
}

export type MessageStatus = 'DRAFT' | 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED'

export const SEND_FORMATS = ['image', 'link_preview'] as const
export type SendFormat = (typeof SEND_FORMATS)[number]

export interface IExecutionSummary {
  total: number
  sent: number
  failed: number
  pending: number
  cancelled: number
}

export interface IMessagePoll {
  choices: string[]
  selectableCount: number
}

export interface IPollInput {
  question: string
  choices: string[]
  multiple: boolean
}

export interface IMessageView {
  messageId: string
  whatsappAccountId: string
  groupIds: string[]
  groupNames: string[]
  accountName: string
  productId: string | null
  productTitle: string | null
  productImage?: string | null
  productMarketplace?: Marketplace | null
  templateId: string | null
  content: string
  media: string[]
  poll?: IMessagePoll | null
  status: MessageStatus
  scheduledAt: string | null
  timezone: string
  batchId: string | null
  // Flag explícita: true quando o disparo deu CLAIM na mensagem (já executou).
  dispatched: boolean
  dispatchedAt: string | null
  sentAt: string | null
  failureReason: string | null
  summary: IExecutionSummary
  createdAt: string
}

// Lote = mensagens agrupadas por batchId (envio de várias ofertas de uma vez).
export interface IBatchSummary {
  batchId: string
  total: number
  scheduled: number
  processing: number
  sent: number
  failed: number
  cancelled: number
  firstScheduledAt: string | null
  lastScheduledAt: string | null
  createdAt: string
}

export interface ISendMessageInput {
  whatsappAccountId: string
  templateId?: string
  productId?: string
  content?: string
  imageUrl?: string
  groupIds?: string[]
  toAllActiveGroups?: boolean
  // Marca todos os membros do grupo na mensagem (Uazapi mentions: "all")
  mentionAll?: boolean
  // Publica a oferta também como status do grupo (só membros veem).
  postToGroupStatus?: boolean
  // undefined = cupom automático; null = sem cupom; string = cupom escolhido.
  couponId?: string | null
  // Envio somente do cupom (sem template/produto/conteúdo).
  couponOnly?: boolean
  // Valores dos campos personalizados {{custom.<nome>}} do template
  customValues?: Record<string, string>
  // Enquete do WhatsApp (sem template/produto/content/cupom/imagem)
  poll?: IPollInput
  // Formato de entrega: foto como arquivo ou cartão de prévia do link.
  sendFormat?: SendFormat
  // "Envio pontual": fura as guardas anti-spam (throttle/hora + cota diária)
  ignoreGuards?: boolean
}

export interface IScheduleMessageInput extends ISendMessageInput {
  scheduledAt: string
  timezone?: string
}

// Preview de elegibilidade dos destinatários (cota diária / limite por hora).
export interface IMessageTargetPreview {
  eligibleGroupIds: string[]
  blocked: Array<{ groupId: string; reason: 'quota' | 'throttle' }>
  throttled: boolean
  limits: { dailyPerGroup: number; perHour: number }
}
