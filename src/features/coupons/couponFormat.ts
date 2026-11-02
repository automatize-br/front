import { MARKETPLACE_LABELS } from '../../types/marketplace.ts'
import type { ICoupon } from '../../types/coupon.ts'

// ============================================================================
// Cupons — formatadores puros (valores em CENTAVOS, horários de Brasília).
// ============================================================================

type CouponBenefitInfo = Pick<
  ICoupon,
  'benefitType' | 'discountType' | 'discountValue' | 'maxDiscountCents'
>
type CouponConditionInfo = Pick<ICoupon, 'minPurchaseCents'>
type CouponValidityInfo = Pick<ICoupon, 'endsAt'>

function formatBRLValue(cents: number): string {
  const reais = cents / 100
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(reais) ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .format(reais)
    .replace(/\u00a0/g, ' ')
}

function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value)}%`
}

function formatBRLExact(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(cents / 100)
    .replace(/\u00a0/g, ' ')
}

export function formatCouponBenefit(coupon: CouponBenefitInfo): string {
  if (coupon.benefitType === 'free_shipping') return 'Frete grátis'
  if (coupon.discountType === 'percent' && coupon.discountValue !== null) {
    const percent = formatPercent(coupon.discountValue)
    return coupon.maxDiscountCents !== null
      ? `${percent} • até ${formatBRLValue(coupon.maxDiscountCents)}`
      : percent
  }
  if (coupon.discountType === 'fixed' && coupon.discountValue !== null) {
    return `${formatBRLValue(coupon.discountValue)} de desconto`
  }
  return 'Desconto'
}

export function formatCouponMessageBenefit(coupon: CouponBenefitInfo): string {
  if (coupon.benefitType === 'free_shipping') return 'Frete grátis'
  if (coupon.discountType === 'percent' && coupon.discountValue !== null) {
    const percent = `${formatPercent(coupon.discountValue)} de desconto`
    return coupon.maxDiscountCents !== null
      ? `${percent} (até ${formatBRLExact(coupon.maxDiscountCents)})`
      : percent
  }
  if (coupon.discountType === 'fixed' && coupon.discountValue !== null) {
    return `${formatBRLExact(coupon.discountValue)} de desconto`
  }
  return 'Desconto'
}

type CouponOnlyInfo = Pick<
  ICoupon,
  | 'marketplace'
  | 'benefitType'
  | 'discountType'
  | 'discountValue'
  | 'maxDiscountCents'
  | 'minPurchaseCents'
  | 'code'
  | 'redeemUrl'
  | 'scopeType'
  | 'scopeStores'
  | 'scopeProducts'
  | 'scopeCategories'
  | 'endsAt'
>

export function formatCouponOnlyMessage(coupon: CouponOnlyInfo): string {
  const lines = [`🎟️ *Cupom ${MARKETPLACE_LABELS[coupon.marketplace]}*`]
  lines.push(`💸 ${formatCouponMessageBenefit(coupon)}`)
  if (coupon.minPurchaseCents !== null) {
    lines.push(`🛒 Compra mínima: ${formatBRLExact(coupon.minPurchaseCents)}`)
  }
  if (coupon.code) lines.push(`🏷️ Código: ${coupon.code}`)
  if (coupon.redeemUrl) lines.push(`🔗 Resgate: ${coupon.redeemUrl}`)
  if (coupon.scopeType === 'stores' && coupon.scopeStores.length > 0) {
    lines.push(`📌 Lojas participantes: ${coupon.scopeStores.slice(0, 5).join(', ')}`)
  } else if (coupon.scopeType === 'products' && coupon.scopeProducts.length > 0) {
    lines.push('📌 Válido em produtos selecionados')
  } else if (coupon.scopeType === 'categories' && coupon.scopeCategories.length > 0) {
    lines.push('📌 Válido em categorias selecionadas')
  }
  if (coupon.endsAt && !Number.isNaN(new Date(coupon.endsAt).getTime())) {
    lines.push(`⏰ Válido até ${formatCouponValidity(coupon)}`)
  }
  return lines.join('\n')
}

export function computeCouponPrice(
  coupon: Pick<ICoupon, 'benefitType' | 'discountType' | 'discountValue' | 'maxDiscountCents' | 'minPurchaseCents'>,
  priceCents: number,
): number | null {
  if (!Number.isFinite(priceCents) || priceCents <= 0) return null
  if (coupon.benefitType !== 'discount' || coupon.discountValue === null) return null
  if (coupon.minPurchaseCents !== null && priceCents < coupon.minPurchaseCents) return null

  let discountCents: number
  if (coupon.discountType === 'percent') {
    if (coupon.discountValue <= 0) return null
    discountCents = Math.round((priceCents * coupon.discountValue) / 100)
  } else if (coupon.discountType === 'fixed') {
    if (coupon.discountValue <= 0) return null
    discountCents = coupon.discountValue
  } else {
    return null
  }

  if (coupon.maxDiscountCents !== null) {
    discountCents = Math.min(discountCents, coupon.maxDiscountCents)
  }
  if (discountCents <= 0) return null
  const finalPrice = priceCents - discountCents
  return finalPrice > 0 ? finalPrice : null
}

export function formatCouponCondition(coupon: CouponConditionInfo): string | null {
  if (coupon.minPurchaseCents === null) return null
  return `Mín. ${formatBRLValue(coupon.minPurchaseCents)}`
}

export function formatCouponValidity(coupon: CouponValidityInfo): string {
  if (!coupon.endsAt) return 'Sem data informada'
  const date = new Date(coupon.endsAt)
  if (Number.isNaN(date.getTime())) return 'Sem data informada'
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

export function toSaoPauloIso(day: string, time: string, fallbackTime = '00:00'): string | null {
  if (!day) return null
  const date = new Date(`${day}T${time || fallbackTime}:00-03:00`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function isoToSaoPauloParts(iso: string | null): { day: string; time: string } {
  if (!iso) return { day: '', time: '' }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return { day: '', time: '' }
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '00'
  return { day, time: `${get('hour')}:${get('minute')}` }
}

export function parseMoneyToCents(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const cleaned = trimmed.replace(/[^\d.,-]/g, '')
  if (!cleaned) return null
  let normalized = cleaned
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else {
    const parts = cleaned.split('.')
    if (parts.length === 2 && parts[1]?.length === 3) {
      normalized = cleaned.replace('.', '')
    }
  }
  const amount = Number(normalized)
  if (!Number.isFinite(amount) || amount < 0) return null
  return Math.round(amount * 100)
}

export function centsToMoney(cents: number | null): string {
  if (cents === null || !Number.isFinite(cents)) return ''
  return (cents / 100).toFixed(2).replace('.', ',')
}
