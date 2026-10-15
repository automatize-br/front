import { describe, it, expect } from 'vitest'
import { renderView, queryByTestId, queryAllByTestId } from '../../../test/render.tsx'
import OfferPreview from '../components/OfferPreview.tsx'
import type { IAutoOfferFound } from '../../../types/autoOffer.ts'

// ============================================================================
// TESTES DE COMPONENTE — OfferPreview (prévia do "Pré-visualizar ofertas")
// ============================================================================

const OFFER = (index: number, overrides: Partial<IAutoOfferFound> = {}): IAutoOfferFound =>
  ({
    key: `k-${index}`,
    marketplace: 'shopee',
    externalProductId: `ext-${index}`,
    title: `Fone Bluetooth ${index}`,
    currentPrice: 12900,
    originalPrice: 19900,
    discountPercentage: 35,
    commissionPercent: null,
    commissionValue: null,
    image: null,
    permalink: `https://shopee.com.br/${index}`,
    affiliateUrl: null,
    categories: ['eletronicos'],
    ...overrides,
  }) as IAutoOfferFound

describe('autoOffers — OfferPreview', () => {
  it('lista as ofertas com contagem, plataforma e preço em BRL (centavos)', async () => {
    const { container, unmount } = await renderView(<OfferPreview offers={[OFFER(1), OFFER(2)]} />)
    expect(container.textContent).toContain('Ofertas que seriam usadas (2)')
    const lines = queryAllByTestId(container, 'preview:')
    expect(lines).toHaveLength(2)
    expect(lines[0]!.textContent).toContain('Fone Bluetooth 1')
    expect(lines[0]!.textContent).toContain('Shopee')
    expect(lines[0]!.textContent).toContain('R$')
    await unmount()
  })

  it('vazio: mensagem "Nenhum oferta corresponde" e sem linhas', async () => {
    const { container, unmount } = await renderView(<OfferPreview offers={[]} />)
    expect(container.textContent).toContain('Nenhuma oferta corresponde')
    expect(queryByTestId(container, 'preview:k-1')).toBeNull()
    await unmount()
  })
})
