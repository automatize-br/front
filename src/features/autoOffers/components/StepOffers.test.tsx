import { describe, it, expect } from 'vitest'
import { renderView } from '../../../test/render.tsx'
import StepOffers from './StepOffers.tsx'

// ============================================================================
// TESTES DE COMPONENTE — StepOffers (etapa 1): nichos DIFERENTES por rodada
// (comportamento sempre ativo, sem switch).
// ============================================================================

const PROPS = {
  name: 'Ofertas automáticas',
  onName: () => undefined,
  marketplaces: [],
  selectedMarketplaces: [],
  onToggleMarketplace: () => undefined,
  categoryOptions: ['eletronicos', 'beleza', 'casa'],
  selectedCategories: ['eletronicos', 'beleza', 'casa'],
  onCategoriesChange: () => undefined,
  tree: [],
  offersPerCategory: 2,
  onOffersPerCategory: () => undefined,
  criterion: 'discount' as const,
  onCriterion: () => undefined,
}

describe('autoOffers — StepOffers', () => {
  it('explica que cada rodada usa nichos diferentes e não tem switch', async () => {
    const { container, unmount } = await renderView(<StepOffers {...PROPS} />)
    expect(container.textContent).toContain('Nichos diferentes a cada rodada')
    expect(container.textContent).toContain('Sempre ativo')
    expect(container.textContent).toContain('até 2 oferta(s), cada uma de um nicho diferente')
    expect(container.querySelector('[role="switch"]')).toBeNull()
    await unmount()
  })

  it('com menos nichos que ofertas, limita a rodada à quantidade de nichos', async () => {
    const { container, unmount } = await renderView(
      <StepOffers {...PROPS} selectedCategories={['eletronicos']} offersPerCategory={3} />,
    )
    expect(container.textContent).toContain('até 1 oferta(s), cada uma de um nicho diferente')
    await unmount()
  })

  it('mostra o rótulo "Ofertas por rodada"', async () => {
    const { container, unmount } = await renderView(<StepOffers {...PROPS} />)
    expect(container.textContent).toContain('Ofertas por rodada')
    await unmount()
  })
})
