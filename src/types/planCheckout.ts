// ============================================================================
// LINKS DE CHECKOUT POR GATEWAY (docs/INTEGRACAO_CAKTO.md · tb_plancheckouts).
//
// O plano é um só (`tb_plans.nickname` = nível do usuário). O que muda por
// gateway é o CHECKOUT: identificador externo, URL e valor cobrado.
// O webhook resolve o plano por `{gateway, externalId}` — sem varrer planos.
// ============================================================================

export type PlanGateway = 'cakto' | 'perfectpay'

export interface IPlanCheckout {
  planCheckoutId: string
  gateway: PlanGateway
  /** Cakto: `offer.id` (sufixo de pay.cakto.com.br/<id>). PerfectPay: productCode. */
  externalId: string
  externalProductId: string | null
  /** Plano interno concedido (nível do usuário). */
  planNickname: string
  label: string | null
  checkoutUrl: string
  amountCents: number | null
  interval: 'month' | 'year' | null
  active: boolean
  source: 'seed' | 'sync' | 'admin'
  createdAt: string
  updatedAt: string
}

export interface IPlanCheckoutPayload {
  gateway: PlanGateway
  externalId: string
  externalProductId?: string | null
  planNickname: string
  label?: string | null
  checkoutUrl: string
  amountCents?: number | null
  interval?: 'month' | 'year' | null
  active?: boolean
}
