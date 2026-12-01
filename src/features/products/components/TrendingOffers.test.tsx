import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView, click } from '../../../test/render.tsx'
import TrendingOffers from './TrendingOffers.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'

vi.mock('../../../services/marketplaceApi.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/marketplaceApi.ts')>()
  return { ...actual, marketplaceApi: { ...actual.marketplaceApi, trendingOffers: vi.fn() } }
})

function item(index: number, title: string): MarketplaceProductSearchResult {
  return {
    marketplace: 'shopee',
    externalProductId: `ext-${index}`,
    title,
    price: 10000 + index,
    originalPrice: 20000 + index,
    currency: 'BRL',
    image: null,
    permalink: `https://shopee.com.br/product/${index}`,
    affiliateUrl: `https://shopee.com.br/product/${index}?af=1`,
    commissionRate: 5,
  }
}

const ITEMS = [item(1, 'Fone Bluetooth'), item(2, 'Smartwatch Series'), item(3, 'Air Fryer')]

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function findLoadMore(container: HTMLElement): HTMLButtonElement | undefined {
  return [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
    button.textContent?.includes('Carregar mais'),
  )
}

async function renderTrending() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = await renderView(
    <QueryClientProvider client={queryClient}>
      <TrendingOffers />
    </QueryClientProvider>,
  )
  await flush()
  return result
}

describe('products — TrendingOffers', () => {
  beforeEach(() => {
    vi.mocked(marketplaceApi.trendingOffers).mockReset()
    vi.mocked(marketplaceApi.trendingOffers).mockResolvedValue(ITEMS)
  })

  it('renderiza os produtos em alta da Shopee', async () => {
    const { container, unmount } = await renderTrending()
    expect(container.textContent).toContain('Produtos em alta na Shopee')
    expect(container.textContent).toContain('Fone Bluetooth')
    expect(container.textContent).toContain('Smartwatch Series')
    expect(container.textContent).toContain('Air Fryer')
    await unmount()
  })

  it('trocar para Maior comissão recarrega com sort commission', async () => {
    const { container, unmount } = await renderTrending()
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Ordenar por"]')!
    await click(trigger)
    const option = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((element) =>
      element.textContent?.includes('Maior comissão'),
    )!
    await click(option)
    await flush()

    expect(vi.mocked(marketplaceApi.trendingOffers)).toHaveBeenLastCalledWith(
      'shopee',
      expect.objectContaining({ sort: 'commission', page: 1, limit: 50 }),
    )
    expect(container.textContent).toContain('Produtos com as maiores comissões da Shopee.')
    await unmount()
  })

  it('uma página com menos itens que o pedido ainda permite carregar mais', async () => {
    const firstPage = Array.from({ length: 12 }, (_, index) => item(index + 1, `Produto ${index + 1}`))
    vi.mocked(marketplaceApi.trendingOffers).mockImplementation(async (_marketplace, params) =>
      params.page === 2 ? [item(99, 'Novidade da segunda página')] : firstPage,
    )
    const { container, unmount } = await renderTrending()

    const loadMore = findLoadMore(container)
    expect(loadMore).toBeDefined()
    await click(loadMore!)
    await flush()

    expect(vi.mocked(marketplaceApi.trendingOffers)).toHaveBeenLastCalledWith(
      'shopee',
      expect.objectContaining({ page: 2, limit: 50 }),
    )
    expect(container.textContent).toContain('Novidade da segunda página')
    await unmount()
  })

  it.each([
    ['a página vem vazia', () => [] as MarketplaceProductSearchResult[]],
    ['a página repete os itens anteriores', (page: MarketplaceProductSearchResult[]) => page],
  ])('o carregar mais some quando a Shopee não traz produtos novos (%s)', async (_label, secondPage) => {
    const firstPage = Array.from({ length: 12 }, (_, index) => item(index + 1, `Produto ${index + 1}`))
    vi.mocked(marketplaceApi.trendingOffers).mockImplementation(async (_marketplace, params) =>
      params.page === 2 ? secondPage(firstPage) : firstPage,
    )
    const { container, unmount } = await renderTrending()

    await click(findLoadMore(container)!)
    await flush()

    expect(vi.mocked(marketplaceApi.trendingOffers)).toHaveBeenLastCalledWith(
      'shopee',
      expect.objectContaining({ page: 2, limit: 50 }),
    )
    expect(findLoadMore(container)).toBeUndefined()
    await unmount()
  })

  it('Maior preço e Menor preço reordenam os cards na tela', async () => {
    vi.mocked(marketplaceApi.trendingOffers).mockResolvedValue([
      { ...item(1, 'Barato'), price: 1000 },
      { ...item(2, 'Caro'), price: 9000 },
      { ...item(3, 'Medio'), price: 5000 },
    ])
    const { container, unmount } = await renderTrending()
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Ordenar por"]')!
    const titles = () =>
      [...container.querySelectorAll<HTMLElement>('[role="listitem"]')].map(
        (element) => element.querySelector('p[title]')?.textContent ?? '',
      )

    await click(trigger)
    const expensive = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (element) => element.textContent === 'Maior preço',
    )!
    await click(expensive)
    await flush()
    expect(titles()).toEqual(['Caro', 'Medio', 'Barato'])

    await click(trigger)
    const cheapest = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (element) => element.textContent === 'Menor preço',
    )!
    await click(cheapest)
    await flush()
    expect(titles()).toEqual(['Barato', 'Medio', 'Caro'])

    await unmount()
  })

  it('o filtro Buscar nesta seleção esconde os itens que não casam', async () => {
    const { container, unmount } = await renderTrending()
    const input = container.querySelector<HTMLInputElement>('input[placeholder="Buscar nesta seleção"]')!

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'smart')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })

    expect(container.textContent).toContain('Smartwatch Series')
    expect(container.textContent).not.toContain('Fone Bluetooth')
    expect(container.textContent).not.toContain('Air Fryer')
    await unmount()
  })
})
