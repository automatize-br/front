// Espelha API/src/types/marketplace.ts e API/src/enums/marketplaces.ts

export const MARKETPLACES = ['shopee', 'amazon', 'mercadolivre', 'netshoes', 'magalu'] as const
export type Marketplace = (typeof MARKETPLACES)[number]

export const MARKETPLACE_LABELS: Record<Marketplace, string> = {
  shopee: 'Shopee',
  amazon: 'Amazon',
  mercadolivre: 'Mercado Livre',
  netshoes: 'Netshoes (Rakuten)',
  magalu: 'Magalu',
}

// Convenção com a API: segredos voltam mascarados; reenviar a máscara preserva
// o valor armazenado.
export const SECRET_MASK = '••••••'

export interface IShopeeCredentials {
  appId: string
  apiSecret: string
  subIds: string[]
}

export interface IAmazonCredentials {
  tag: string
  accessKey: string | null
  secretKey: string | null
}

export interface IMercadoLivreCredentials {
  tag: string
  code: string | null
}

export interface INetshoesCredentials {
  clientId: string
  clientSecret: string | null
  sid: string | null
  nominalCoupon: string | null
  blockedCoupons: string[]
}

export interface IMagaluCredentials {
  partnerStore: string
}

export type MarketplaceAccountStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'EXPIRED'

export interface IMarketplaceAccountView {
  marketplaceAccountId: string
  marketplace: Marketplace
  status: MarketplaceAccountStatus
  lastTestAt: string | null
  credentials: Record<string, unknown>
}

export interface IAffiliateLink {
  affiliateLinkId: string
  marketplace: Marketplace
  originalUrl: string
  affiliateUrl: string
  externalProductId: string | null
  trackingId: string | null
  createdAt: string
}

export interface IPaginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}
