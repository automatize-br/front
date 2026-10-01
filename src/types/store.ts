// ============================================================================
// Loja — tipos (espelham a API `GET /store/products` e `/store/purchases`).
// ============================================================================

export interface IStoreProduct {
  code: string
  name: string
  short: string | null
  description: string | null
  kind: string
  planNickname: string | null
  resource: string | null
  platform: string | null
  amountCents: number
  originalPriceCents: number | null
  discountPercent: number | null
  billing: string | null
  coverUrl: string | null
  included: string[]
  extraWhatsappNumbers: number
  checkoutUrl: string | null
}

export interface IStorePurchase {
  code: string
  productCode: string | null
  kind: string
  planNickname: string | null
  resource: string | null
  platform: string | null
  quantity: number
  periodEnd: string | null
  status: string
}
