import { describe, it, expect, vi } from 'vitest'
import { renderView, click } from '../../../test/render.tsx'
import BulkSaveBar from '../components/BulkSaveBar.tsx'

// ============================================================================
// TESTES DE COMPONENTE — BulkSaveBar (selecionar todas + salvar selecionadas)
// ============================================================================

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  return [...container.querySelectorAll('button')].find((button) => button.textContent?.includes(text)) as HTMLButtonElement
}

describe('products — BulkSaveBar', () => {
  it('mostra a contagem e desabilita "Salvar selecionadas" com 0 selecionadas', async () => {
    const { container, unmount } = await renderView(
      <BulkSaveBar
        allSelected={false}
        selectedCount={0}
        selectableCount={3}
        saving={false}
        onToggleAll={() => undefined}
        onSave={() => undefined}
      />,
    )
    expect(container.textContent).toContain('0 selecionada(s)')
    expect(findButton(container, 'Salvar selecionadas').disabled).toBe(true)
    await unmount()
  })

  it('"Selecionar todas" dispara onToggleAll(true)', async () => {
    const onToggleAll = vi.fn()
    const { container, unmount } = await renderView(
      <BulkSaveBar
        allSelected={false}
        selectedCount={0}
        selectableCount={3}
        saving={false}
        onToggleAll={onToggleAll}
        onSave={() => undefined}
      />,
    )
    const selectAll = findButton(container, 'Selecionar todas')
    expect(selectAll.disabled).toBe(false)
    await click(selectAll)
    expect(onToggleAll).toHaveBeenCalledWith(true)
    await unmount()
  })

  it('"Selecionar todas" fica desabilitado sem ofertas selecionáveis', async () => {
    const { container, unmount } = await renderView(
      <BulkSaveBar
        allSelected={false}
        selectedCount={0}
        selectableCount={0}
        saving={false}
        onToggleAll={() => undefined}
        onSave={() => undefined}
      />,
    )
    expect(findButton(container, 'Selecionar todas').disabled).toBe(true)
    await unmount()
  })

  it('"Salvar selecionadas" dispara onSave quando há seleção', async () => {
    const onSave = vi.fn()
    const { container, unmount } = await renderView(
      <BulkSaveBar
        allSelected
        selectedCount={2}
        selectableCount={2}
        saving={false}
        onToggleAll={() => undefined}
        onSave={onSave}
      />,
    )
    expect(container.textContent).toContain('2 selecionada(s)')
    const save = findButton(container, 'Salvar selecionadas')
    expect(save.disabled).toBe(false)
    await click(save)
    expect(onSave).toHaveBeenCalledTimes(1)
    await unmount()
  })
})
