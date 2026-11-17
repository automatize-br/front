import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { renderView } from '../../../test/render.tsx'
import TodaySchedulesCard from '../components/TodaySchedulesCard.tsx'
import type { IMessageView } from '../../../types/message.ts'

function message(overrides: Partial<IMessageView>): IMessageView {
  return {
    messageId: 'message-1',
    whatsappAccountId: 'account-1',
    groupIds: ['group-1'],
    groupNames: ['Grupo 1'],
    accountName: 'Conta 1',
    productId: null,
    productTitle: 'Produto 1',
    templateId: null,
    content: 'Conteúdo',
    media: [],
    status: 'SCHEDULED',
    scheduledAt: new Date(2026, 4, 15, 14, 30).toISOString(),
    timezone: 'America/Sao_Paulo',
    batchId: null,
    dispatched: false,
    dispatchedAt: null,
    sentAt: null,
    failureReason: null,
    summary: { total: 1, sent: 0, failed: 0, pending: 1, cancelled: 0 },
    createdAt: new Date(2026, 4, 15, 8, 0).toISOString(),
    ...overrides,
  }
}

async function render(ui: ReactNode): Promise<{ container: HTMLElement; unmount: () => void }> {
  return renderView(<MemoryRouter>{ui}</MemoryRouter>)
}

describe('dashboard — TodaySchedulesCard', () => {
  it('mostra miniatura, plataforma e horário de cada agendamento', async () => {
    const item = message({
      productImage: 'https://cdn.example.com/produto.webp',
      productMarketplace: 'shopee',
      groupIds: ['group-1', 'group-2'],
    })
    const { container, unmount } = await render(<TodaySchedulesCard items={[item]} loading={false} />)
    const text = container.textContent ?? ''

    expect(container.querySelector('img.size-12')?.getAttribute('src')).toBe('https://cdn.example.com/produto.webp')
    expect(text).toContain('Shopee · 2 grupos')
    expect(text).toContain('14:30')
    expect(text).toContain('agendamento · 2 destinos')
    await unmount()
  })

  it('usa o ícone no lugar da foto e a conta quando não há plataforma', async () => {
    const item = message({ productImage: null, productMarketplace: null })
    const { container, unmount } = await render(<TodaySchedulesCard items={[item]} loading={false} />)
    const text = container.textContent ?? ''

    expect(container.querySelector('img.size-12')).toBeNull()
    expect(text).toContain('1 grupo · Conta 1')
    await unmount()
  })

  it('mostra o excedente e o link para todos os agendamentos', async () => {
    const items = Array.from({ length: 7 }).map((_, index) =>
      message({ messageId: `message-${index}`, groupIds: ['group-1', 'group-2'] }),
    )
    const { container, unmount } = await render(<TodaySchedulesCard items={items} loading={false} />)
    const text = container.textContent ?? ''

    expect(text).toContain('+2 agendamentos hoje')
    expect(text).toContain('Ver todos')
    expect(container.querySelectorAll('li')).toHaveLength(5)
    await unmount()
  })
})
