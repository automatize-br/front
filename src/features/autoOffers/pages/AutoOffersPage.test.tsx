import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import AutoOffersPage from './AutoOffersPage.tsx'
import type { IAutoOffer, IAutoOfferCapabilities } from '../../../types/autoOffer.ts'
import type { SendFormat } from '../../../types/message.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { IPlanLimitsResponse } from '../../../types/user.ts'

vi.mock('../../../services/autoOfferApi.ts', () => ({
  autoOfferApi: {
    list: vi.fn(),
    create: vi.fn(),
    toggle: vi.fn(),
    remove: vi.fn(),
    clearOffers: vi.fn(),
    capabilities: vi.fn(),
  },
}))

vi.mock('../../../services/planApi.ts', () => ({
  planApi: { getLimits: vi.fn() },
}))

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn() },
  groupApi: { list: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  templateApi: { getAll: vi.fn() },
}))

vi.mock('../components/StepOffers.tsx', () => ({
  default: ({ onCategoriesChange }: { onCategoriesChange: (ids: string[]) => void }) => (
    <button type="button" onClick={() => onCategoriesChange(['eletronicos'])}>
      Escolher categoria
    </button>
  ),
}))

vi.mock('../components/StepSchedule.tsx', () => ({
  default: () => <div>Programação</div>,
}))

vi.mock('../components/StepDestinations.tsx', () => ({
  default: ({
    onGroupIds,
    onSendFormat,
    onPostToGroupStatus,
  }: {
    onGroupIds: (ids: string[]) => void
    onSendFormat: (format: SendFormat) => void
    onPostToGroupStatus: (value: boolean) => void
  }) => (
    <>
      <button
        type="button"
        onClick={() => {
          onGroupIds(['group-1'])
          onSendFormat('link_preview')
        }}
      >
        Preparar destinos
      </button>
      <button type="button" onClick={() => onPostToGroupStatus(true)}>
        Ativar status
      </button>
    </>
  ),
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
  monitoringEnabled: false,
  monitoringConfig: null,
}

const capabilities: IAutoOfferCapabilities = {
  marketplaces: ['shopee'],
  categories: { canonical: ['eletronicos'], curated: [], tree: [] },
  maxActive: 2,
  activeCount: 0,
  searchBudget: { remaining: 10, limit: 10 },
}

const plan: IPlanLimitsResponse = {
  level: 'pro',
  limits: {
    segments: 10,
    whatsappConnections: 2,
    telegramConnections: 0,
    automations: 2,
    sendingGroups: 10,
    monitoringGroups: 10,
    aiMessagesPerDay: 100,
    dailyPerGroup: 100,
    messagesPerHour: 60,
    dailyUserTotal: 1000,
    minSendGapMinutes: 30,
    groupsPerSend: 10,
  },
  marketplaces: ['shopee'],
}

const autoOffer = { autoOfferId: 'auto-1', name: 'Ofertas automáticas' } as IAutoOffer

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(text),
  )
  if (!button) throw new Error(`Botão não encontrado: ${text}`)
  return button
}

describe('AutoOffersPage', () => {
  beforeEach(() => {
    vi.mocked(autoOfferApi.list).mockReset()
    vi.mocked(autoOfferApi.create).mockReset()
    vi.mocked(autoOfferApi.capabilities).mockReset()
    vi.mocked(planApi.getLimits).mockReset()
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(templateApi.getAll).mockReset()

    vi.mocked(autoOfferApi.list).mockResolvedValue({ items: [], activeCount: 0, maxActive: 2 })
    vi.mocked(autoOfferApi.create).mockResolvedValue(autoOffer)
    vi.mocked(autoOfferApi.capabilities).mockResolvedValue(capabilities)
    vi.mocked(planApi.getLimits).mockResolvedValue(plan)
    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([account])
    vi.mocked(groupApi.list).mockResolvedValue({
      items: [group],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    })
    vi.mocked(templateApi.getAll).mockResolvedValue([])
  })

  it('criar automação envia o formato de oferta escolhido', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AutoOffersPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    await click(buttonByText(container, 'Escolher categoria'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Preparar destinos'))
    await click(buttonByText(container, 'Criar automação'))

    expect(autoOfferApi.create).toHaveBeenCalledWith(expect.objectContaining({ sendFormat: 'link_preview' }))
    await unmount()
  })

  it('com "Postar também no status do grupo" ligado, o envio pede o status do grupo', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AutoOffersPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    await click(buttonByText(container, 'Escolher categoria'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Preparar destinos'))
    await click(buttonByText(container, 'Ativar status'))
    await click(buttonByText(container, 'Criar automação'))

    expect(autoOfferApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ postToGroupStatus: true }),
    )
    await unmount()
  })
})
