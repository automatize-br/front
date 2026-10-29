import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { renderView, click } from '../../test/render.tsx'
import DatePicker from './DatePicker.tsx'

// ============================================================================
// TESTES DE COMPONENTE — DatePicker (calendário próprio + min/max + teclado)
// ============================================================================

async function keydown(element: Element, key: string): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

function panelOf(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>('[role="dialog"]')
}

function dayOf(container: HTMLElement, key: string): HTMLButtonElement {
  return container.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)!
}

describe('components — DatePicker', () => {
  it('abre ao clicar e mostra o mês do value', async () => {
    const { container, unmount } = await renderView(
      <DatePicker aria-label="Data" value="2026-10-24" onChange={() => undefined} />,
    )
    const trigger = container.querySelector('button')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(panelOf(container)?.textContent).toContain('Outubro 2026')
    await unmount()
  })

  it('clicar num dia chama onChange com YYYY-MM-DD e fecha', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <DatePicker aria-label="Data" value="2026-10-24" onChange={onChange} />,
    )
    await click(container.querySelector('button')!)
    await click(dayOf(container, '2026-10-15'))

    expect(onChange).toHaveBeenCalledWith('2026-10-15')
    expect(panelOf(container)).toBeNull()
    await unmount()
  })

  it('dia menor que min fica disabled', async () => {
    const { container, unmount } = await renderView(
      <DatePicker aria-label="Data" value="2026-10-24" min="2026-10-20" onChange={() => undefined} />,
    )
    await click(container.querySelector('button')!)

    expect(dayOf(container, '2026-10-19').disabled).toBe(true)
    expect(dayOf(container, '2026-10-20').disabled).toBe(false)
    await unmount()
  })

  it('Escape fecha o painel', async () => {
    const { container, unmount } = await renderView(
      <DatePicker aria-label="Data" value="2026-10-24" onChange={() => undefined} />,
    )
    const trigger = container.querySelector('button')!
    await click(trigger)
    expect(panelOf(container)).not.toBeNull()

    await keydown(panelOf(container)!, 'Escape')
    expect(panelOf(container)).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
    await unmount()
  })
})
