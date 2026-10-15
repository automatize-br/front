import { describe, it, expect, vi } from 'vitest'
import { renderView, click, queryByTestId, queryAllByTestId } from '../../../test/render.tsx'
import ChipGroup from '../components/ChipGroup.tsx'

// ============================================================================
// TESTES DE COMPONENTE — ChipGroup (seleção de categorias/plataformas/dias)
// ============================================================================

describe('autoOffers — ChipGroup', () => {
  it('renderiza um botão por opção com aria-pressed coerente com a seleção', async () => {
    const { container, unmount } = await renderView(
      <ChipGroup
        options={['eletronicos', 'casa']}
        selected={['eletronicos']}
        onToggle={() => undefined}
        getLabel={(value) => value}
        testId="chip"
      />,
    )
    const chips = queryAllByTestId(container, 'chip:')
    expect(chips).toHaveLength(2)
    expect(chips[0]!.getAttribute('aria-pressed')).toBe('true')
    expect(chips[1]!.getAttribute('aria-pressed')).toBe('false')
    await unmount()
  })

  it('clicar um chip dispara onToggle com o valor', async () => {
    const onToggle = vi.fn()
    const { container, unmount } = await renderView(
      <ChipGroup options={['shopee']} selected={[]} onToggle={onToggle} getLabel={(value) => value} testId="mk" />,
    )
    await click(queryByTestId(container, 'mk:shopee')!)
    expect(onToggle).toHaveBeenCalledWith('shopee')
    await unmount()
  })

  it('sem opções → mostra a mensagem de vazio (quando informada)', async () => {
    const { container, unmount } = await renderView(
      <ChipGroup options={[]} selected={[]} onToggle={() => undefined} getLabel={(v) => v} emptyMessage="Sem plataformas afiliadas" />,
    )
    expect(container.textContent).toContain('Sem plataformas afiliadas')
    await unmount()
  })
})
