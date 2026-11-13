import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { renderView } from '../../../test/render.tsx'
import SendsByPlatformCard from '../components/SendsByPlatformCard.tsx'
import type { ISendsToday } from '../../../types/metrics.ts'

const data: ISendsToday = {
  day: '2026-05-15',
  total: 12,
  byMarketplace: [
    { marketplace: 'shopee', count: 8 },
    { marketplace: 'mercadolivre', count: 4 },
  ],
  other: 0,
}

async function render(ui: ReactNode): Promise<{ container: HTMLElement; unmount: () => void }> {
  return renderView(<MemoryRouter>{ui}</MemoryRouter>)
}

describe('dashboard — SendsByPlatformCard', () => {
  it('mostra o total, as plataformas e o resumo acessível do gráfico', async () => {
    const { container, unmount } = await render(
      <SendsByPlatformCard data={data} resetAt={new Date(2026, 4, 16, 0, 0).toISOString()} loading={false} />,
    )
    const text = container.textContent ?? ''

    expect(text).toContain('Envios por plataforma')
    expect(text).toContain('2 plataformas')
    expect(text).toContain('Renova às 00:00')
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Envios por plataforma: Shopee 8, Mercado Livre 4',
    )
    await unmount()
  })

  it('usa o singular com um único envio e uma única plataforma', async () => {
    const { container, unmount } = await render(
      <SendsByPlatformCard
        data={{ ...data, total: 1, byMarketplace: [{ marketplace: 'shopee', count: 1 }] }}
        resetAt={null}
        loading={false}
      />,
    )
    const text = container.textContent ?? ''

    expect(text).toContain('envio · 1 plataforma')
    expect(text).not.toContain('Renova às')
    await unmount()
  })

  it('mostra o item Outros com os envios sem produto', async () => {
    const { container, unmount } = await render(
      <SendsByPlatformCard data={{ ...data, total: 15, other: 3 }} resetAt={null} loading={false} />,
    )

    expect(container.textContent).toContain('Outros')
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('Outros 3')
    await unmount()
  })

  it('mantém o estado vazio quando não há envios', async () => {
    const { container, unmount } = await render(
      <SendsByPlatformCard
        data={{ day: '2026-05-15', total: 0, byMarketplace: [], other: 0 }}
        resetAt={null}
        loading={false}
      />,
    )
    const text = container.textContent ?? ''

    expect(text).toContain('Nenhum envio hoje ainda')
    expect(text).toContain('Explorar ofertas')
    expect(container.querySelector('[role="img"]')).toBeNull()
    await unmount()
  })
})
