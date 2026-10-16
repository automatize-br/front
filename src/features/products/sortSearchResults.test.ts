import { describe, it, expect } from 'vitest'

import { discountRatio, sortSearchResults } from './sortSearchResults.ts'
import type { MarketplaceProductSearchResult } from '../../types/marketplace.ts'

const item = (overrides: Partial<MarketplaceProductSearchResult> = {}): MarketplaceProductSearchResult => ({
  marketplace: 'shopee',
  externalProductId: null,
  title: 'Oferta',
  price: null,
  originalPrice: null,
  currency: null,
  image: null,
  permalink: null,
  affiliateUrl: null,
  commissionRate: null,
  ...overrides,
})

describe('sortSearchResults', () => {
  it('relevância mantém a ordem original e devolve a mesma referência', () => {
    const items = [item({ title: 'A' }), item({ title: 'B' }), item({ title: 'C' })]
    const sorted = sortSearchResults(items, 'relevance')
    expect(sorted).toBe(items)
    expect(sorted.map((entry) => entry.title)).toEqual(['A', 'B', 'C'])
  })

  it('price_asc ordena do menor para o maior preço', () => {
    const items = [item({ title: 'A', price: 300 }), item({ title: 'B', price: 100 }), item({ title: 'C', price: 200 })]
    expect(sortSearchResults(items, 'price_asc').map((entry) => entry.title)).toEqual(['B', 'C', 'A'])
  })

  it('price_desc ordena do maior para o menor preço', () => {
    const items = [item({ title: 'A', price: 300 }), item({ title: 'B', price: 100 }), item({ title: 'C', price: 200 })]
    expect(sortSearchResults(items, 'price_desc').map((entry) => entry.title)).toEqual(['A', 'C', 'B'])
  })

  it('discount_desc ordena pelo maior desconto', () => {
    const items = [
      item({ title: 'A', price: 80, originalPrice: 100 }),
      item({ title: 'B', price: 50, originalPrice: 100 }),
      item({ title: 'C', price: 90, originalPrice: 100 }),
    ]
    expect(sortSearchResults(items, 'discount_desc').map((entry) => entry.title)).toEqual(['B', 'A', 'C'])
  })

  it('itens sem preço (ou sem desconto) vão para o final nos três modos', () => {
    const semPrecoA = item({ title: 'Sem A' })
    const barato = item({ title: 'Barato', price: 100, originalPrice: 200 })
    const semPrecoB = item({ title: 'Sem B', originalPrice: 500 })
    const caro = item({ title: 'Caro', price: 300, originalPrice: 400 })
    const items = [semPrecoA, barato, semPrecoB, caro]

    expect(sortSearchResults(items, 'price_asc').map((entry) => entry.title)).toEqual(['Barato', 'Caro', 'Sem A', 'Sem B'])
    expect(sortSearchResults(items, 'price_desc').map((entry) => entry.title)).toEqual(['Caro', 'Barato', 'Sem A', 'Sem B'])
    expect(sortSearchResults(items, 'discount_desc').map((entry) => entry.title)).toEqual(['Barato', 'Caro', 'Sem A', 'Sem B'])
  })

  it('não muta o array de entrada', () => {
    const items = [item({ title: 'A', price: 300 }), item({ title: 'B', price: 100 })]
    const before = [...items]
    sortSearchResults(items, 'price_asc')
    sortSearchResults(items, 'discount_desc')
    expect(items).toEqual(before)
    expect(items.map((entry) => entry.title)).toEqual(['A', 'B'])
  })
})

describe('discountRatio', () => {
  it('calcula o desconto quando há preço promocional menor que o original', () => {
    expect(discountRatio(item({ price: 75, originalPrice: 100 }))).toBeCloseTo(0.25)
  })

  it('sem preço, sem original ou sem desconto → null', () => {
    expect(discountRatio(item({ price: 100 }))).toBeNull()
    expect(discountRatio(item({ originalPrice: 100 }))).toBeNull()
    expect(discountRatio(item({ price: 100, originalPrice: 100 }))).toBeNull()
    expect(discountRatio(item({ price: 150, originalPrice: 100 }))).toBeNull()
    expect(discountRatio(item({ price: 100, originalPrice: 0 }))).toBeNull()
  })
})
