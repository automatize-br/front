import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { renderView, click } from '../../test/render.tsx'
import Select from './Select.tsx'

// ============================================================================
// TESTES DE COMPONENTE — Select (dropdown único + busca automática + a11y)
// ============================================================================

const OPTIONS = [
  { value: 'shopee', label: 'Shopee' },
  { value: 'amazon', label: 'Amazon' },
  { value: 'aliexpress', label: 'AliExpress' },
]

async function keydown(el: Element, key: string): Promise<void> {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

async function type(el: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function triggerOf(container: HTMLElement): HTMLButtonElement {
  return container.querySelector<HTMLButtonElement>('button')!
}

function comboboxOf(container: HTMLElement): HTMLInputElement {
  return container.querySelector<HTMLInputElement>('[role="combobox"]')!
}

function optionsOf(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[role="option"]')]
}

describe('components — Select', () => {
  it('abre pelo clique e lista as opções', async () => {
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value={null} onChange={() => undefined} />,
    )
    const trigger = triggerOf(container)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(optionsOf(container).map((option) => option.textContent)).toEqual(['Shopee', 'Amazon', 'AliExpress'])
    await unmount()
  })

  it('escolher uma opção chama onChange com o value e fecha', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value={null} onChange={onChange} />,
    )
    await click(triggerOf(container))
    await click(optionsOf(container)[1]!)

    expect(onChange).toHaveBeenCalledWith('amazon')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(0)
    await unmount()
  })

  it('mostra o placeholder quando o value não existe nas opções', async () => {
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value="inexistente" onChange={() => undefined} placeholder="Selecione a plataforma" />,
    )
    expect(triggerOf(container).textContent).toContain('Selecione a plataforma')
    await unmount()
  })

  it('disabled não abre', async () => {
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value={null} onChange={() => undefined} disabled />,
    )
    const trigger = triggerOf(container)
    expect(trigger.disabled).toBe(true)

    await click(trigger)
    await keydown(trigger, 'ArrowDown')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(0)
    await unmount()
  })

  it('teclado: ArrowDown abre e ArrowDown + Enter escolhe', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value={null} onChange={onChange} />,
    )
    const trigger = triggerOf(container)
    await keydown(trigger, 'ArrowDown')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)

    await keydown(trigger, 'ArrowDown')
    await keydown(trigger, 'Enter')
    expect(onChange).toHaveBeenCalledWith('amazon')
    await unmount()
  })

  it('Escape fecha o painel e devolve o foco ao gatilho', async () => {
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={OPTIONS} value={null} onChange={() => undefined} />,
    )
    const trigger = triggerOf(container)
    await click(trigger)
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(3)

    await keydown(trigger, 'Escape')
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(0)
    expect(document.activeElement).toBe(trigger)
    await unmount()
  })

  it('a busca aparece com mais de 8 opções e filtra ignorando acento', async () => {
    const many = Array.from({ length: 9 }).map((_, index) => ({ value: `v${index}`, label: `Opção ${index}` }))
    const { container, unmount } = await renderView(
      <Select aria-label="Muitas" options={many} value={null} onChange={() => undefined} />,
    )
    await click(triggerOf(container))
    await type(comboboxOf(container), 'opcao 7')

    expect(optionsOf(container).map((option) => option.textContent)).toEqual(['Opção 7'])
    await unmount()
  })

  it('lista pequena (até 8 opções) não mostra a busca', async () => {
    const { container, unmount } = await renderView(
      <Select aria-label="Poucas" options={OPTIONS} value={null} onChange={() => undefined} />,
    )
    await click(triggerOf(container))
    expect(container.querySelector('[role="combobox"]')).toBeNull()
    await unmount()
  })

  it('opção disabled não chama onChange', async () => {
    const onChange = vi.fn()
    const withDisabled = [...OPTIONS, { value: 'shein', label: 'Shein', disabled: true }]
    const { container, unmount } = await renderView(
      <Select aria-label="Plataforma" options={withDisabled} value={null} onChange={onChange} />,
    )
    await click(triggerOf(container))
    await click(optionsOf(container)[3]!)

    expect(onChange).not.toHaveBeenCalled()
    expect(container.querySelectorAll('[role="option"]')).toHaveLength(4)
    await unmount()
  })

  it('label visível fica associado ao id do gatilho (htmlFor)', async () => {
    const { container, unmount } = await renderView(
      <Select label="Ordenar por" options={OPTIONS} value={null} onChange={() => undefined} />,
    )
    const label = container.querySelector('label')!
    const trigger = triggerOf(container)
    expect(label.textContent).toBe('Ordenar por')
    expect(trigger.id).toBeTruthy()
    expect(label.htmlFor).toBe(trigger.id)
    await unmount()
  })
})
