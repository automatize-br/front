import type { MarketplaceProductSearchResult } from '../../types/marketplace.ts'

export const RESULT_SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevância' },
  { value: 'discount_desc', label: 'Maior desconto' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
] as const

export type ResultSort = (typeof RESULT_SORT_OPTIONS)[number]['value']

export function discountRatio(item: MarketplaceProductSearchResult): number | null {
  const { price, originalPrice } = item
  if (typeof price !== 'number' || typeof originalPrice !== 'number') return null
  if (originalPrice <= 0 || originalPrice <= price) return null
  return (originalPrice - price) / originalPrice
}

export function sortSearchResults(items: MarketplaceProductSearchResult[], sort: ResultSort): MarketplaceProductSearchResult[] {
  if (sort === 'relevance') return items

  const valueOf = (item: MarketplaceProductSearchResult): number | null => {
    if (sort === 'discount_desc') return discountRatio(item)
    return typeof item.price === 'number' ? item.price : null
  }

  const withValue: Array<{ item: MarketplaceProductSearchResult; value: number }> = []
  const withoutValue: MarketplaceProductSearchResult[] = []
  for (const item of items) {
    const value = valueOf(item)
    if (value === null) withoutValue.push(item)
    else withValue.push({ item, value })
  }

  withValue.sort((a, b) => (sort === 'price_asc' ? a.value - b.value : b.value - a.value))

  return [...withValue.map((entry) => entry.item), ...withoutValue]
}
