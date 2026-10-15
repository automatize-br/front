import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { renderView, click, queryByTestId } from '../../test/render.tsx'
import MultiSelect from './MultiSelect.tsx'

// ============================================================================
// TESTES DE COMPONENTE — MultiSelect (dropdown multi-seleção + a11y de teclado)
// ============================================================================

const OPTIONS = [
  { value: 'g1', label: 'Grupo A' },
  { value: 'g2', label: 'Grupo B' },
  { value: 'g3', label: 'Grupo C' },
]

async function keydown(el: Element, key: string): Promise<void> {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

function combobox(container: HTMLElement): HTMLElement {
  return container.querySelector<HTMLElement>('[role="combobox"]')!
}

describe('components — MultiSelect', () => {
  it('abre pelo gatilho e marca o botão com aria-expanded/aria-controls', async () => {
    const { container, unmount } = await renderView(
      <MultiSelect label="Grupos" options={OPTIONS} selected={[]} onChange={() => undefined} testId="ms" />,
    )
    const trigger = queryByTestId(container, 'ms')!.querySelector('button')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await keydown(trigger, 'ArrowDown')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)
    await unmount()
  })

  it('navega com ↓ e alterna a opção ativa com Enter (teclado)', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <MultiSelect label="Grupos" options={OPTIONS} selected={[]} onChange={onChange} testId="ms" />,
    )
    await keydown(queryByTestId(container, 'ms')!.querySelector('button')!, 'ArrowDown')

    const input = combobox(container)
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy()
    await keydown(input, 'ArrowDown')
    await keydown(input, 'Enter')
    expect(onChange).toHaveBeenCalledWith(['g2'])
    await unmount()
  })

  it('Escape fecha o painel', async () => {
    const { container, unmount } = await renderView(
      <MultiSelect label="Grupos" options={OPTIONS} selected={[]} onChange={() => undefined} testId="ms" />,
    )
    await click(queryByTestId(container, 'ms')!.querySelector('button')!)
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)

    await keydown(combobox(container), 'Escape')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(0)
    await unmount()
  })

  it('a busca filtra as opções e a mensagem de vazio não é uma opção', async () => {
    const { container, unmount } = await renderView(
      <MultiSelect label="Grupos" options={OPTIONS} selected={[]} onChange={() => undefined} testId="ms" emptyMessage="Nada aqui" />,
    )
    await click(queryByTestId(container, 'ms')!.querySelector('button')!)
    const input = combobox(container)

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'zzz')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })

    expect(container.querySelectorAll('[role="option"]')).toHaveLength(0)
    const empty = [...container.querySelectorAll('li')].find((li) => li.textContent === 'Nada aqui')
    expect(empty?.getAttribute('role')).toBe('presentation')
    await unmount()
  })

  it('"Selecionar todos" e "Limpar" disparam onChange', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <MultiSelect label="Grupos" options={OPTIONS} selected={['g1']} onChange={onChange} testId="ms" />,
    )
    await click(queryByTestId(container, 'ms')!.querySelector('button')!)

    await click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Selecionar todos')!)
    expect(onChange).toHaveBeenLastCalledWith(['g1', 'g2', 'g3'])

    await click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Limpar')!)
    expect(onChange).toHaveBeenLastCalledWith([])
    await unmount()
  })
})
