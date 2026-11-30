import { describe, it, expect, vi } from 'vitest'
import { renderView, click } from '../../../test/render.tsx'
import StepOffers from './StepOffers.tsx'

// ============================================================================
// TESTES DE COMPONENTE — StepOffers (etapa 1): opção "1 nicho por rodada".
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
  oneCategoryPerCycle: false,
  onOneCategoryPerCycle: () => undefined,
  criterion: 'discount' as const,
  onCriterion: () => undefined,
}

describe('autoOffers — StepOffers', () => {
  it('mostra a opção desligada e o total de ofertas por rodada', async () => {
    const { container, unmount } = await renderView(<StepOffers {...PROPS} />)
    expect(container.textContent).toContain('1 nicho por rodada')
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle).not.toBeNull()
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(container.textContent).toContain('Serão buscadas até 6 ofertas por rodada')
    await unmount()
  })

  it('ligar o switch avisa o pai com true', async () => {
    const onOneCategoryPerCycle = vi.fn()
    const { container, unmount } = await renderView(
      <StepOffers {...PROPS} onOneCategoryPerCycle={onOneCategoryPerCycle} />,
    )
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    await click(toggle)
    expect(onOneCategoryPerCycle).toHaveBeenCalledWith(true)
    await unmount()
  })

  it('ligado, explica o rodízio entre os nichos selecionados', async () => {
    const { container, unmount } = await renderView(<StepOffers {...PROPS} oneCategoryPerCycle />)
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(container.textContent).toContain('até 2 ofertas de 1 nicho, em rodízio entre 3 nicho(s)')
    await unmount()
  })
})
