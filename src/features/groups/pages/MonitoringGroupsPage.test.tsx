import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import MonitoringGroupsPage from './MonitoringGroupsPage.tsx'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn(), sync: vi.fn() },
  groupApi: {
    stats: vi.fn(),
    list: vi.fn(),
    listCaptures: vi.fn(),
    setMonitoring: vi.fn(),
    saveMonitoringConfig: vi.fn(),
  },
}))

const account: IWhatsappAccountView = {
  whatsappAccountId: 'account-1',
  instanceName: 'conta-1',
  provider: 'uazapi',
  displayName: 'Conta 1',
  phoneNumber: null,
  status: 'CONNECTED',
  capabilities: {
    supportsGroups: true,
    supportsGroupMessages: true,
    supportsMedia: true,
    supportsScheduling: true,
  },
  groupsCount: 1,
  lastConnectedAt: null,
  lastSyncAt: null,
}

const inactiveGroup: IGroupView = {
  groupId: 'group-2',
  name: 'Grupo Beta',
  externalGroupId: 'external-2',
  participantCount: 80,
  status: 'ACTIVE',
  sendOffers: true,
  segmentId: null,
  whatsappAccountId: 'account-1',
  accountName: 'Conta 1',
  monitoringEnabled: false,
  monitoringConfig: null,
}

const group: IGroupView = {
  groupId: 'group-1',
  name: 'Grupo Alpha',
  externalGroupId: 'external-1',
  participantCount: 120,
  status: 'ACTIVE',
  sendOffers: true,
  segmentId: null,
  whatsappAccountId: 'account-1',
  accountName: 'Conta 1',
  monitoringEnabled: true,
  monitoringConfig: {
    marketplaces: ['shopee'],
    requiredKeywords: [],
    blockedKeywords: [],
    repeatWindowHours: 24,
    templateId: null,
    includeCoupon: true,
    autoOfferId: 'auto-offer-1',
    autoOfferName: 'Ofertas da manhã',
    lastCapturedAt: new Date(2026, 10, 18, 10, 0).toISOString(),
  },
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
    <MemoryRouter initialEntries={['/monitoring-groups']}>
      <QueryClientProvider client={client}>
        <MonitoringGroupsPage />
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

describe('MonitoringGroupsPage', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.stats).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(groupApi.listCaptures).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([account])
    vi.mocked(groupApi.stats).mockResolvedValue({
      totalGroups: 1,
      sendingActive: 0,
      sendingLimit: 10,
      monitoredActive: 1,
      monitoredLimit: 5,
    })
    vi.mocked(groupApi.list).mockImplementation(async (filters) => {
      const items =
        filters?.monitoring === 'active'
          ? [group]
          : filters?.monitoring === 'inactive'
            ? [inactiveGroup]
            : [group, inactiveGroup]
      return {
        items,
        total: items.length,
        page: filters?.page ?? 1,
        limit: filters?.limit ?? 10,
        totalPages: 1,
      }
    })
    vi.mocked(groupApi.listCaptures).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      summary: { captured: 0, sent: 0, waiting: 0, refused: 0 },
    })
  })

  it('ver ofertas de um grupo abre a aba de ofertas capturadas filtrada pelo grupo', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const viewOffers = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Ver ofertas'),
    )
    if (!viewOffers) throw new Error('Botão Ver ofertas não encontrado')
    await click(viewOffers)

    const capturesTab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((tab) =>
      tab.textContent?.includes('Ofertas capturadas'),
    )
    expect(capturesTab?.getAttribute('aria-selected')).toBe('true')
    expect(container.textContent).toContain('Nenhuma oferta capturada no período')

    const groupSelect = container.querySelector<HTMLButtonElement>('button[aria-label="Grupo"]')
    expect(groupSelect?.textContent).toContain('Grupo Alpha')
    expect(groupApi.listCaptures).toHaveBeenCalledWith(expect.objectContaining({ groupId: 'group-1' }))
    await unmount()
  })

  it('filtrar por captura ativa lista só os grupos com captura ligada', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(container.textContent).toContain('Grupo Beta')

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Filtrar por captura"]')
    if (!trigger) throw new Error('Filtro por captura não encontrado')
    await click(trigger)

    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
      item.textContent?.includes('Captura ativa'),
    )
    if (!option) throw new Error('Opção Captura ativa não encontrada')
    await click(option)

    expect(groupApi.list).toHaveBeenCalledWith(expect.objectContaining({ monitoring: 'active' }))
    expect(container.textContent).toContain('Grupo Alpha')
    expect(container.textContent).not.toContain('Grupo Beta')
    await unmount()
  })
})
