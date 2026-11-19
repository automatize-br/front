import { describe, it, expect, vi } from 'vitest'
import { renderView, click } from '../../../test/render.tsx'
import StepDestinations from './StepDestinations.tsx'

// ============================================================================
// TESTES DE COMPONENTE — StepDestinations (etapa 3): opção "Mencionar todos".
// ============================================================================

const PROPS = {
  accounts: [],
  accountId: '',
  onAccountId: () => undefined,
  templates: [],
  templateIds: [],
  onTemplateIds: () => undefined,
  templateRotation: 'sequence' as const,
  onTemplateRotation: () => undefined,
  groups: [],
  groupIds: [],
  onGroupIds: () => undefined,
  sendingLimit: null,
  name: 'Ofertas automáticas',
  marketplaces: [],
  categoriesCount: 0,
  scheduleText: 'Todos os dias, das 08:00 às 22:00',
  dailyPerGroup: null,
}

describe('autoOffers — StepDestinations', () => {
  it('renderiza "Mencionar todos" desligado', async () => {
    const { container, unmount } = await renderView(
      <StepDestinations {...PROPS} mentionAll={false} onMentionAll={() => undefined} />,
    )
    expect(container.textContent).toContain('Mencionar todos')
    expect(container.textContent).toContain('Marca todos os membros do grupo na mensagem')
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle).not.toBeNull()
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    await unmount()
  })

  it('clicar no switch "Mencionar todos os membros" avisa o pai com true', async () => {
    const onMentionAll = vi.fn()
    const { container, unmount } = await renderView(
      <StepDestinations {...PROPS} mentionAll={false} onMentionAll={onMentionAll} />,
    )
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    await click(toggle)
    expect(onMentionAll).toHaveBeenCalledWith(true)
    await unmount()
  })
})
