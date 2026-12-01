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
  sendFormat: 'image' as const,
  onSendFormat: () => undefined,
  groups: [],
  groupIds: [],
  onGroupIds: () => undefined,
  sendingLimit: null,
  name: 'Ofertas automáticas',
  marketplaces: [],
  categoriesCount: 0,
  scheduleText: 'Todos os dias, das 08:00 às 22:00',
  dailyPerGroup: null,
  postToGroupStatus: false,
  onPostToGroupStatus: () => undefined,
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

  it('clicar no switch "Postar também no status do grupo" avisa o pai com true', async () => {
    const onPostToGroupStatus = vi.fn()
    const { container, unmount } = await renderView(
      <StepDestinations {...PROPS} mentionAll={false} onMentionAll={() => undefined} onPostToGroupStatus={onPostToGroupStatus} />,
    )
    const toggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Postar também no status do grupo"]',
    )
    if (!toggle) throw new Error('Toggle de status não encontrado')
    await click(toggle)
    expect(onPostToGroupStatus).toHaveBeenCalledWith(true)
    await unmount()
  })

  it('mostra Foto + texto por padrão e avisa a troca para prévia do link', async () => {
    const onSendFormat = vi.fn()
    const { container, unmount } = await renderView(
      <StepDestinations {...PROPS} mentionAll={false} onMentionAll={() => undefined} onSendFormat={onSendFormat} />,
    )

    const radios = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
    const image = radios.find((button) => button.textContent?.includes('Foto + texto'))
    const preview = radios.find((button) => button.textContent?.includes('Prévia do link'))
    expect(image?.getAttribute('aria-checked')).toBe('true')
    expect(preview?.getAttribute('aria-checked')).toBe('false')

    if (!preview) throw new Error('Opção Prévia do link não encontrada')
    await click(preview)
    expect(onSendFormat).toHaveBeenCalledWith('link_preview')
    await unmount()
  })
})
