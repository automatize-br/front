import { describe, it, expect } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import ProductResultCard from '../components/ProductResultCard.tsx'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'

// ============================================================================
// TESTES DE COMPONENTE — ProductResultCard
// O card precisa mostrar o "preço de antes" (quando existe promoção) e a
// COMISSÃO informada pela plataforma. Antes a comissão não era exibida em
// nenhum card da grade — bug reportado pelo usuário.
// ============================================================================

const base: MarketplaceProductSearchResult = {
  marketplace: 'shopee',
  externalProductId: '123',
  title: 'Fone Bluetooth',
  price: 12990,
  originalPrice: null,
  currency: 'BRL',
  image: null,
  permalink: 'https://shopee.com.br/product/1/2',
  affiliateUrl: 'https://s.shopee.com.br/abc',
  commissionRate: null,
}

async function render(result: MarketplaceProductSearchResult): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderView(
    <QueryClientProvider client={client}>
      <ProductResultCard result={result} onSend={() => undefined} />
    </QueryClientProvider>,
  )
}

describe('products — ProductResultCard', () => {
  it('mostra a comissão (%) quando a plataforma informa', async () => {
    const { container, unmount } = await render({ ...base, commissionRate: 36 })
    expect(container.textContent).toContain('Comissão 36%')
    await unmount()
  })

  it('mostra também o VALOR em reais (estimado sobre o preço)', async () => {
    // price 129,90 (centavos 12990) × 36% = R$ 46,76
    const { container, unmount } = await render({ ...base, commissionRate: 36 })
    const text = (container.textContent ?? '').split(String.fromCharCode(160)).join(' ')
    expect(text).toContain('Comissão 36% · R$ 46,76')
    await unmount()
  })

  it('sem preço não inventa valor em reais (só o percentual)', async () => {
    const { container, unmount } = await render({ ...base, price: null, commissionRate: 36 })
    const text = (container.textContent ?? '').split(String.fromCharCode(160)).join(' ')
    expect(text).toContain('Comissão 36%')
    expect(text).not.toContain('R$ 0,00')
    await unmount()
  })

  it('avisa "Comissão não informada" quando a plataforma não manda o dado', async () => {
    const { container, unmount } = await render({ ...base, commissionRate: null })
    expect(container.textContent).toContain('Comissão não informada')
    // Nunca inventa número nem afirma "sem comissão" (ausência ≠ zero).
    expect(container.textContent).not.toContain('R$ 0,00')
    expect(container.textContent).not.toContain('Comissão 0')
    await unmount()
  })

  it('mostra preço de antes riscado + selo de desconto quando há promoção', async () => {
    const { container, unmount } = await render({ ...base, price: 12990, originalPrice: 16238 })
    // O Intl usa espaço não separável no valor — compara só o número.
    expect(container.textContent).toContain('162,38')
    expect(container.textContent).toContain('-20% OFF')
    expect(container.querySelector('s')?.textContent).toContain('162,38')
    await unmount()
  })

  it('sem preço de antes não inventa valor riscado nem selo', async () => {
    const { container, unmount } = await render({ ...base, originalPrice: null })
    expect(container.textContent).not.toContain('OFF')
    expect(container.querySelector('s')).toBeNull()
    await unmount()
  })
})
