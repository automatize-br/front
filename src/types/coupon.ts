import type { Marketplace } from './marketplace.ts'

// ============================================================================
// Cupons — espelha o contrato da API (/coupons). Valores monetários em CENTAVOS.
// ============================================================================

export const COUPON_BENEFIT_TYPES = ['discount', 'free_shipping'] as const
export type CouponBenefitType = (typeof COUPON_BENEFIT_TYPES)[number]

export const COUPON_DISCOUNT_TYPES = ['percent', 'fixed'] as const
export type CouponDiscountType = (typeof COUPON_DISCOUNT_TYPES)[number]

export const COUPON_REDEEM_TYPES = ['code', 'link', 'code_and_link'] as const
export type CouponRedeemType = (typeof COUPON_REDEEM_TYPES)[number]

export const COUPON_SCOPE_TYPES = ['all', 'stores', 'products', 'categories'] as const
export type CouponScopeType = (typeof COUPON_SCOPE_TYPES)[number]

export const COUPON_STATUSES = ['active', 'paused', 'scheduled', 'expired'] as const
export type CouponStatus = (typeof COUPON_STATUSES)[number]

export interface ICoupon {
  couponId: string
  marketplace: Marketplace
  name: string
  benefitType: CouponBenefitType
  discountType: CouponDiscountType | null
  /** Percentual (1 a 100) ou valor fixo em CENTAVOS. */
  discountValue: number | null
  maxDiscountCents: number | null
  redeemType: CouponRedeemType
  code: string | null
  redeemUrl: string | null
  scopeType: CouponScopeType
  scopeStores: string[]
  scopeProducts: string[]
  scopeCategories: string[]
  minPurchaseCents: number | null
  startsAt: string | null
  endsAt: string | null
  paused: boolean
  suggestInOffers: boolean
  includeInAutomations: boolean
  autoOfferIds: string[]
  status: CouponStatus
  createdAt: string
  updatedAt: string
}

export interface ICouponInput {
  marketplace: Marketplace
  name: string
  benefitType: CouponBenefitType
  discountType: CouponDiscountType | null
  discountValue: number | null
  maxDiscountCents: number | null
  redeemType: CouponRedeemType
  code: string | null
  redeemUrl: string | null
  scopeType: CouponScopeType
  scopeStores: string[]
  scopeProducts: string[]
  scopeCategories: string[]
  minPurchaseCents: number | null
  startsAt: string | null
  endsAt: string | null
  paused: boolean
  suggestInOffers: boolean
  includeInAutomations: boolean
  autoOfferIds: string[]
}

export type ICouponCreate = ICouponInput
export type ICouponUpdate = Partial<ICouponInput>

export interface ICouponFilters {
  search?: string
  marketplace?: Marketplace
  status?: CouponStatus
  page?: number
  limit?: number
}

export interface ICompatibleCoupon {
  coupon: ICoupon
  /** false = lojas específicas: só entra por escolha manual. */
  confirmed: boolean
  priceWithCouponCents: number | null
}

export interface ICompatibleCoupons {
  suggestedCouponId: string | null
  items: ICompatibleCoupon[]
}

export interface ICouponLink {
  couponLinkId: string
  marketplace: Marketplace
  originalUrl: string
  affiliateUrl: string | null
  convertedAt: string | null
  createdAt: string
}
