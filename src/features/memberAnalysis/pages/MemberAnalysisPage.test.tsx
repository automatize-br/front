import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { renderView } from '../../../test/render.tsx'
import { groupApi } from '../../../services/whatsappApi.ts'
import { memberAnalyticsApi } from '../../../services/memberAnalyticsApi.ts'
import MemberAnalysisPage from '../pages/MemberAnalysisPage.tsx'
import { rangeFromPreset } from '../memberAnalysisData.ts'
import type { IMemberAnalytics } from '../../../types/memberAnalytics.ts'
import type { IGroupView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/memberAnalyticsApi.ts', () => ({
  memberAnalyticsApi: { get: vi.fn() },
}))

vi.mock('../../../services/whatsappApi.ts', () => ({
  groupApi: { list: vi.fn() },
}))

const analytics: IMemberAnalytics = {
  from: '2026-10-12',
  to: '2026-10-18',
  monitoringSince: '2026-10-01',
  kpis: {
    participants: 4104,
    joins: 120,
    leaves: 36,
    net: 84,
    netPercent: 2.09,
  },
  series: [
    {
      day: '2026-10-12',
      participants: 4020,
      joins: 10,
      leaves: 2,
      net: 8,
      exitRate: 0.05,
    },
    {
      day: '2026-10-13',
      participants: 4104,
      joins: 12,
      leaves: 3,
      net: 9,
      exitRate: 0.07,
    },
  ],
  groups: [
    {
      groupId: 'group-1',
      name: 'Grupo Alpha',
      participants: 2500,
      joins: 70,
      leaves: 20,
      net: 50,
    },
  ],
  weekdays: [
    { weekday: 0, joins: 5, leaves: 1 },
    { weekday: 1, joins: 8, leaves: 2 },
    { weekday: 2, joins: 6, leaves: 1 },
    { weekday: 3, joins: 9, leaves: 3 },
    { weekday: 4, joins: 7, leaves: 2 },
    { weekday: 5, joins: 4, leaves: 1 },
    { weekday: 6, joins: 3, leaves: 1 },
  ],
}

const group: IGroupView = {
  groupId: 'group-1',
  name: 'Grupo Alpha',
  externalGroupId: 'external-1',
  participantCount: 2500,
  status: 'ACTIVE',
  sendOffers: true,
  segmentId: null,
  whatsappAccountId: 'account-1',
  accountName: 'Conta 1',
  monitoringEnabled: true,
  monitoringConfig: null,
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPage(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderView(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MemberAnalysisPage />
      </MemoryRouter>
    </QueryClientProvider>,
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

describe('memberAnalysis — MemberAnalysisPage', () => {
  beforeEach(() => {
    vi.mocked(memberAnalyticsApi.get).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(groupApi.list).mockResolvedValue({
      items: [group],
      total: 1,
      page: 1,
      limit: 200,
      totalPages: 1,
    })
  })

  it('mostra os KPIs formatados em pt-BR', async () => {
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue(analytics)
    const { container, unmount } = await renderPage()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('4.104')
    expect(text).toContain('+84')
    expect(text).toContain('2,09% sobre a base inicial')
    expect(text).toContain('Participantes atuais')
    expect(text).toContain('Grupos que mais cresceram')
    await unmount()
  })

  it('mostra o estado de coleta quando monitoringSince é null', async () => {
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue({ ...analytics, monitoringSince: null })
    const { container, unmount } = await renderPage()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Ainda estamos coletando os dados')
    expect(text).toContain('4.104')
    expect(text).not.toContain('Evolução de participantes')
    await unmount()
  })

  it('busca o novo intervalo ao trocar o período', async () => {
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue(analytics)
    const { container, unmount } = await renderPage()
    await flush()

    await click(selectTrigger(container, 'Período'))
    await click(selectOption(container, 'Últimos 30 dias'))

    const expected = rangeFromPreset('30d', new Date())
    expect(memberAnalyticsApi.get).toHaveBeenLastCalledWith({ from: expected.from, to: expected.to })
    await unmount()
  })

  it('esconde o card de grupos quando um grupo está filtrado', async () => {
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue(analytics)
    const { container, unmount } = await renderPage()
    await flush()

    expect(container.textContent).toContain('Grupos que mais cresceram')

    await click(selectTrigger(container, 'Grupo'))
    await click(selectOption(container, 'Grupo Alpha'))

    expect(container.textContent).not.toContain('Grupos que mais cresceram')
    expect(container.textContent).toContain('Padrão por dia da semana')
    expect(memberAnalyticsApi.get).toHaveBeenLastCalledWith(
      expect.objectContaining({ groupId: 'group-1' }),
    )
    await unmount()
  })

  it('o filtro de grupo lista só os grupos com envio de ofertas ligado', async () => {
    const unselected: IGroupView = { ...group, groupId: 'group-2', name: 'Grupo Beta', sendOffers: false }
    vi.mocked(groupApi.list).mockImplementation(async (filters) => {
      const items = [group, unselected].filter(
        (item) => filters?.sendOffers === undefined || item.sendOffers === filters.sendOffers,
      )
      return { items, total: items.length, page: 1, limit: 200, totalPages: 1 }
    })
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue(analytics)
    const { container, unmount } = await renderPage()
    await flush()

    await click(selectTrigger(container, 'Grupo'))

    expect(container.textContent).toContain('Grupo Alpha')
    expect(container.textContent).not.toContain('Grupo Beta')
    await unmount()
  })

  it('sem grupo selecionado, mostra o aviso com o caminho para Meus grupos no lugar dos números', async () => {
    vi.mocked(groupApi.list).mockResolvedValue({ items: [], total: 0, page: 1, limit: 200, totalPages: 0 })
    vi.mocked(memberAnalyticsApi.get).mockResolvedValue(analytics)
    const { container, unmount } = await renderPage()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Nenhum grupo selecionado')
    expect(text).toContain('Ir para Meus grupos')
    expect(text).not.toContain('Participantes atuais')
    expect(container.querySelector('a[href="/sending-groups"]')).not.toBeNull()
    await unmount()
  })
})
