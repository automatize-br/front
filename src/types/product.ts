import type { Marketplace } from './marketplace.ts'

export const PRODUCT_STATUSES = ['ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export interface IProductCoupon {
  code: string
  conditions: string | null
  expiresAt: string | null
}

export interface IProduct {
  productId: string
  userId: string
  segmentId: string | null
  marketplace: Marketplace
  externalProductId: string | null
  title: string
  description: string | null
  images: string[]
  originalPrice: number | null
  currentPrice: number | null
  discountPercentage: number | null
  commissionPercent: number | null
  commissionValue: number | null
  currency: string
  extractionSource: 'deterministic' | 'ai' | null
  needsReview: boolean
  reviewReasons: string[]
  aiModelVersion: string | null
  coupons: IProductCoupon[]
  originalUrl: string
  affiliateUrl: string | null
  favorite: boolean
  metadata: Record<string, unknown> | null
  status: ProductStatus
  version: number
  createdAt: string
  updatedAt: string
}

/** Oferta salva AUTOMATICAMENTE pelo módulo Ofertas Automáticas (metadata.source). */
export function isAutoOfferProduct(product: Pick<IProduct, 'metadata'>): boolean {
  return product.metadata !== null && product.metadata['source'] === 'autoOffers'
}

export interface IProductCreate {
  marketplace: Marketplace
  title: string
  originalUrl: string
  segmentId?: string | null
  externalProductId?: string | null
  description?: string | null
  images?: string[]
  originalPrice?: number | null
  currentPrice?: number | null
  commissionPercent?: number | null
  commissionValue?: number | null
  affiliateUrl?: string | null
  favorite?: boolean
  extractionSource?: 'deterministic' | 'ai' | null
  needsReview?: boolean
  reviewReasons?: string[]
  aiModelVersion?: string | null
}

export interface IProductFilters {
  page?: number
  limit?: number
  marketplace?: Marketplace
  segmentId?: string
  favorite?: boolean
  status?: ProductStatus
  search?: string
  minDiscount?: number
  minPrice?: number
  maxPrice?: number
  minCommissionPercent?: number
  minCommissionValue?: number
  sort?: 'recent' | 'price_asc' | 'price_desc' | 'discount_desc' | 'commission_desc'
}

export interface ISegment {
  segmentId: string
  name: string
  description: string | null
  createdAt: string
}
