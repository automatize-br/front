import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { renderView, click, queryByTestId, queryAllByTestId } from '../../../test/render.tsx'
import GroupPicker from '../components/GroupPicker.tsx'

// ============================================================================
// TESTES DE COMPONENTE — GroupPicker (busca, seleção e paginação)
// ============================================================================

const GROUPS = Array.from({ length: 8 }, (_, index) => ({
  groupId: `g${index + 1}`,
  name: index < 2 ? `Alfa ${index + 1}` : `Grupo ${index + 1}`,
  participantCount: 10 + index,
}))

describe('autoOffers — GroupPicker', () => {
  it('renderiza só pageSize linhas e o intervalo da página', async () => {
    const { container, unmount } = await renderView(
      <GroupPicker groups={GROUPS} selected={[]} onChange={() => undefined} />,
    )
    expect(queryAllByTestId(container, 'group:')).toHaveLength(6)
    expect(container.textContent).toContain('1–6 de 8 grupos')
    await unmount()
  })

  it('clicar numa linha adiciona o id à seleção', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <GroupPicker groups={GROUPS} selected={[]} onChange={onChange} />,
    )
    await click(queryByTestId(container, 'group:g2')!)
    expect(onChange).toHaveBeenCalledWith(['g2'])
    await unmount()
  })

  it('"Selecionar todos" marca todos os filtrados', async () => {
    const onChange = vi.fn()
    const { container, unmount } = await renderView(
      <GroupPicker groups={GROUPS} selected={[]} onChange={onChange} />,
    )
    await click(queryByTestId(container, 'select-all')!)
    expect(onChange).toHaveBeenCalledWith(GROUPS.map((group) => group.groupId))
    await unmount()
  })

  it('a busca filtra as linhas pelo nome', async () => {
    const { container, unmount } = await renderView(
      <GroupPicker groups={GROUPS} selected={[]} onChange={() => undefined} />,
    )
    const input = container.querySelector<HTMLInputElement>('input')!

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'alfa')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })

    expect(queryAllByTestId(container, 'group:')).toHaveLength(2)
    expect(container.textContent).toContain('Alfa 1')
    expect(container.textContent).toContain('1–2 de 2 grupos')
    await unmount()
  })
})
