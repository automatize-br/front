import { describe, it, expect } from 'vitest'

import { discountRatio, sortSearchResults, RESULT_SORT_OPTIONS } from './sortSearchResults.ts'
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

  it('commission_desc ordena pela MAIOR comissão (%)', () => {
    const items = [
      item({ title: 'A', commissionRate: 7 }),
      item({ title: 'B', commissionRate: 20 }),
      item({ title: 'C', commissionRate: 12 }),
    ]
    expect(sortSearchResults(items, 'commission_desc').map((entry) => entry.title)).toEqual(['B', 'C', 'A'])
  })

  it('commission_desc: sem comissão informada vai para o fim (nunca inventa)', () => {
    const items = [
      item({ title: 'Sem comissão' }),
      item({ title: 'Baixa', commissionRate: 3 }),
      item({ title: 'Alta', commissionRate: 18 }),
    ]
    expect(sortSearchResults(items, 'commission_desc').map((entry) => entry.title)).toEqual(['Alta', 'Baixa', 'Sem comissão'])
  })

  it('commission_value_desc ordena pelo MAIOR valor em R$ (preço × taxa)', () => {
    const items = [
      item({ title: 'A', price: 20000, commissionRate: 30 }), // R$ 200,00 × 30% = R$ 60,00
      item({ title: 'B', price: 2000, commissionRate: 50 }), // R$ 20,00 × 50% = R$ 10,00 (maior %, menor R$)
      item({ title: 'C', price: 5000, commissionRate: 20 }), // R$ 50,00 × 20% = R$ 10,00
    ]
    expect(sortSearchResults(items, 'commission_value_desc').map((entry) => entry.title)).toEqual(['A', 'B', 'C'])
  })

  it('commission_value_desc: sem preço ou sem taxa vai para o fim', () => {
    const items = [
      item({ title: 'Sem preço', commissionRate: 30 }),
      item({ title: 'Sem taxa', price: 9000 }),
      item({ title: 'Vale', price: 10000, commissionRate: 8 }),
    ]
    expect(sortSearchResults(items, 'commission_value_desc').map((entry) => entry.title)).toEqual([
      'Vale',
      'Sem preço',
      'Sem taxa',
    ])
  })

  it('o seletor oferece as duas ordenações por comissão (pedido do cliente)', () => {
    const labels = RESULT_SORT_OPTIONS.map((option) => option.label)
    expect(labels).toContain('Maior comissão (%)')
    expect(labels).toContain('Maior comissão (R$)')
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
