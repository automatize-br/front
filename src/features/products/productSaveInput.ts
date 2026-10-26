import { productApi } from '../../services/productApi.ts'
import type { MarketplaceProductSearchResult } from '../../types/marketplace.ts'
import type { IProduct, IProductCreate } from '../../types/product.ts'

export function buildProductInput(result: MarketplaceProductSearchResult): IProductCreate {
  return {
    marketplace: result.marketplace,
    title: result.title ?? '',
    originalUrl: result.permalink ?? '',
    externalProductId: result.externalProductId,
    images: result.image ? [result.image] : [],
    currentPrice: result.price,
    originalPrice: result.originalPrice,
    commissionPercent:
      result.commissionRate != null ? Math.min(100, Math.max(0, result.commissionRate)) : null,
    affiliateUrl: result.affiliateUrl,
    favorite: true,
    ...(result.extractionSource ? { extractionSource: result.extractionSource } : {}),
    ...(result.needsReview !== undefined ? { needsReview: result.needsReview } : {}),
    ...(result.reviewReasons ? { reviewReasons: result.reviewReasons } : {}),
    ...(result.aiModelVersion !== undefined ? { aiModelVersion: result.aiModelVersion } : {}),
  }
}

export function resultKey(result: MarketplaceProductSearchResult): string {
  return result.externalProductId ?? result.permalink ?? result.title ?? ''
}

export async function saveProduct(result: MarketplaceProductSearchResult): Promise<IProduct> {
  const product = await productApi.create(buildProductInput(result))
  if (!product.favorite) {
    try {
      return await productApi.update(product.productId, { favorite: true })
    } catch {
      return product
    }
  }
  return product
}
