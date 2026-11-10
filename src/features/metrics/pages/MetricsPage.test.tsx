import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { metricsApi } from '../../../services/metricsApi.ts'
import MetricsPage from '../pages/MetricsPage.tsx'
import type { IMetricsPerformance } from '../../../types/metrics.ts'

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 640, height: 280 }}>{children}</div>
    ),
  }
})

vi.mock('../../../services/metricsApi.ts', () => ({
  metricsApi: {
    getPerformance: vi.fn(),
    syncPerformance: vi.fn(),
  },
}))

const performance: IMetricsPerformance = {
  period: '7d',
  marketplace: 'all',
  from: '2026-10-12T03:00:00.000Z',
  to: '2026-10-19T02:59:59.000Z',
  previousFrom: '2026-10-05T03:00:00.000Z',
  previousTo: '2026-10-12T02:59:59.000Z',
  shopeeConnected: true,
  lastSyncAt: new Date(2026, 9, 18, 14, 35).toISOString(),
  kpis: {
    commissionCents: { value: 218764, previous: 178900 },
    orders: { value: 120, previous: 100 },
    clicks: { value: 4200, previous: 3500 },
    conversionRate: { value: 1.9, previous: 1.6 },
  },
  series: [
    { day: '2026-10-12', clicks: 500, orders: 10, commissionCents: 10000 },
    { day: '2026-10-13', clicks: 600, orders: 14, commissionCents: 18000 },
    { day: '2026-10-14', clicks: 700, orders: 18, commissionCents: 24000 },
  ],
  topProducts: [
    {
      itemName: 'Fone Bluetooth',
      imageUrl: null,
      orders: 12,
      commissionCents: 50000,
    },
  ],
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPage(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderView(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <MetricsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}

function selectTrigger(container: HTMLElement, label: string): HTMLButtonElement {
  const trigger = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!trigger) throw new Error(`Select não encontrado: ${label}`)
  return trigger
}

function selectOption(container: HTMLElement, label: string): HTMLElement {
  const option = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!option) throw new Error(`Opção não encontrada: ${label}`)
  return option
}

function buttonByText(container: HTMLElement, label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!button) throw new Error(`Botão não encontrado: ${label}`)
  return button
}

function tabButton(container: HTMLElement, label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!button) throw new Error(`Aba não encontrada: ${label}`)
  return button
}

describe('metrics — MetricsPage', () => {
  beforeEach(() => {
    vi.mocked(metricsApi.getPerformance).mockReset()
    vi.mocked(metricsApi.syncPerformance).mockReset()
    vi.mocked(metricsApi.getPerformance).mockResolvedValue(performance)
    vi.mocked(metricsApi.syncPerformance).mockResolvedValue({
      synced: 3,
      lastSyncAt: new Date(2026, 9, 18, 15, 0).toISOString(),
    })
  })

  it('mostra os KPIs formatados com as variações', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('R$ 2.187,64')
    expect(text).toContain('4.200')
    expect(text).toContain('1,9%')
    expect(text).toContain('+22,3%')
    expect(text).toContain('+0,3 p.p.')
    expect(text).toContain('vs. período anterior')
    expect(text).toContain('Atualizado às 14:35')
    await unmount()
  })

  it('mostra o aviso para conectar a Shopee quando não há conta', async () => {
    vi.mocked(metricsApi.getPerformance).mockResolvedValue({
      ...performance,
      shopeeConnected: false,
    })
    const { container, unmount } = await renderPage()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Conecte a API da Shopee para ver pedidos e comissões')
    expect(text).toContain('Conectar Shopee')
    expect(container.querySelector('a[href="/settings/platforms"]')).not.toBeNull()
    await unmount()
  })

  it('busca o novo período ao trocar o filtro', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    await click(selectTrigger(container, 'Período'))
    await click(selectOption(container, 'Últimos 30 dias'))

    expect(metricsApi.getPerformance).toHaveBeenLastCalledWith({ period: '30d', marketplace: 'all' })
    await unmount()
  })

  it('troca o subtítulo ao alternar as abas do gráfico', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(container.textContent).toContain('Cliques por dia')

    await click(tabButton(container, 'Pedidos'))
    expect(container.textContent).toContain('Pedidos por dia')

    await click(tabButton(container, 'Comissão'))
    expect(container.textContent).toContain('Comissão por dia')
    await unmount()
  })

  it('chama a sincronização no botão Atualizar', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    await click(buttonByText(container, 'Atualizar'))

    expect(metricsApi.syncPerformance).toHaveBeenCalledTimes(1)
    await unmount()
  })
})
