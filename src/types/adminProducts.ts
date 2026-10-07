// Tipos para administração de produtos da loja (coleção perfectpay_products)

export interface IAdminStoreProduct {
  productCode: string
  name: string | null
  kind: string
  planCode: string | null
  planNickname: string | null
  amountCents: number
  extraWhatsappNumbers: number
  active: boolean
  manualOverride: boolean
  isSubscription: boolean
  short: string | null
  description: string | null
  resource: string | null
  platform: string | null
  originalPriceCents: number | null
  discountPercent: number | null
  billing: string | null
  coverUrl: string | null
  included: string[]
  checkoutUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface IAdminStoreProductInput {
  name: string
  kind?: 'plan' | 'extra' | 'unknown'
  amountCents: number
  originalPriceCents?: number | null
  discountPercent?: number | null
  billing?: 'monthly' | 'yearly' | null
  short?: string | null
  description?: string | null
  coverUrl?: string | null
  checkoutUrl?: string | null
  planCode?: string | null
  planNickname?: string | null
  resource?: string | null
  platform?: string | null
  included?: string[]
  extraWhatsappNumbers?: number
  isSubscription?: boolean
  active?: boolean
}

export interface IAdminStoreProductPatch {
  name?: string
  kind?: string
  amountCents?: number
  originalPriceCents?: number | null
  discountPercent?: number | null
  billing?: string | null
  short?: string | null
  description?: string | null
  coverUrl?: string | null
  checkoutUrl?: string | null
  planCode?: string | null
  planNickname?: string | null
  resource?: string | null
  platform?: string | null
  included?: string[]
  extraWhatsappNumbers?: number
  isSubscription?: boolean
}
