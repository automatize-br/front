import type { IProduct } from '../../../types/product.ts'
import { formatBRL, formatPercent } from '../../../utils/format.ts'

// ============================================================================
// Comissão por venda informada pela PLATAFORMA (Shopee).
// - `commissionPercent`: taxa em % (0–100)
// - `commissionValue`: valor por venda em CENTAVOS (mesma unidade de preço)
//
// Tela INTERNA: a comissão é para o afiliado decidir o que divulgar — ela NUNCA
// entra no anúncio enviado aos grupos de clientes (DEC-010). Quando a plataforma
// não informa, não mostramos nada (nunca inventamos número).
// ============================================================================

type CommissionSource = Pick<IProduct, 'commissionPercent' | 'commissionValue'>

export interface Commission {
  percent: number | null
  value: number | null
}

/** `null` quando a plataforma não informou nem % nem valor. */
export function commissionOf(product: CommissionSource): Commission | null {
  const percent = product.commissionPercent ?? null
  const value = product.commissionValue ?? null
  return percent === null && value === null ? null : { percent, value }
}

/**
 * Valor por venda em CENTAVOS a partir do preço e da taxa.
 * Espelha `API/src/helpers/commission.ts` (`Math.round(price * rate / 100)`),
 * usado quando a plataforma informa só o percentual (ex.: busca/Produtos em
 * alta) — o card de "Minhas ofertas" lê o valor já gravado no produto.
 */
export function commissionValueOf(
  priceCents: number | null | undefined,
  ratePercent: number | null | undefined,
): number | null {
  if (priceCents === null || priceCents === undefined) return null
  if (ratePercent === null || ratePercent === undefined) return null
  if (!Number.isFinite(priceCents) || !Number.isFinite(ratePercent)) return null
  if (priceCents < 0 || ratePercent < 0 || ratePercent > 100) return null
  return Math.round((priceCents * ratePercent) / 100)
}

/** Texto curto: "36%" · "R$ 12,34" · "36% · R$ 12,34". */
export function commissionLabel(product: CommissionSource): string {
  const parts: string[] = []
  if (product.commissionPercent !== null && product.commissionPercent !== undefined) {
    parts.push(formatPercent(product.commissionPercent))
  }
  if (product.commissionValue !== null && product.commissionValue !== undefined) {
    parts.push(formatBRL(product.commissionValue))
  }
  return parts.join(' · ')
}
