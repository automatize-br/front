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
import type { IAutoOffer, IAutoOfferCapabilities, IAutoOfferListItem } from '../../../types/autoOffer.ts'
import type { SendFormat } from '../../../types/message.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { IPlanLimitsResponse } from '../../../types/user.ts'

vi.mock('../../../services/autoOfferApi.ts', () => ({
  autoOfferApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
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
  default: ({
    name,
    onName,
    onCategoriesChange,
  }: {
    name: string
    onName: (value: string) => void
    onCategoriesChange: (ids: string[]) => void
  }) => (
    <>
      <input aria-label="Nome da automação" value={name} onChange={(event) => onName(event.target.value)} />
      <button type="button" onClick={() => onCategoriesChange(['eletronicos'])}>
        Escolher categoria
      </button>
    </>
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

const autoOfferListItem: IAutoOfferListItem = {
  autoOfferId: 'auto-1',
  userId: 'u1',
  name: 'Achadinhos diários',
  enabled: true,
  categories: { canonical: ['eletronicos'], curated: [] },
  marketplaces: ['shopee'],
  offersPerCategory: 3,
  oneCategoryPerCycle: false,
  criterion: 'discount',
  repeatDays: 7,
  whatsappAccountId: 'account-1',
  groupIds: ['group-1'],
  mentionAll: false,
  postToGroupStatus: false,
  templateId: null,
  templateIds: [],
  templateRotation: 'sequence',
  sendFormat: 'image',
  timezone: 'America/Sao_Paulo',
  schedule: {
    startDate: null,
    endDate: null,
    daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    windowStart: '08:00',
    windowEnd: '22:00',
    minIntervalMinutes: 40,
    maxIntervalMinutes: 70,
    dailyPerGroup: null,
  },
  runningSince: null,
  nextRunAt: null,
  lastRunAt: null,
  runNowRequestedAt: null,
  runNowRequestId: null,
  createdAt: '',
  updatedAt: '',
  lastExecution: null,
  pendingCount: 0,
  nextSendAt: null,
}

// Documento antigo: campos novos ausentes e schedule sem daysOfWeek.
const legacyAutoOffer = {
  autoOfferId: 'auto-legacy',
  userId: 'u1',
  name: 'Automação antiga',
  enabled: true,
  categories: { canonical: ['eletronicos'], curated: [] },
  whatsappAccountId: 'account-1',
  groupIds: ['group-1'],
  templateId: null,
  schedule: {
    startDate: null,
    endDate: null,
    windowStart: '08:00',
    windowEnd: '22:00',
    minIntervalMinutes: 40,
    maxIntervalMinutes: 70,
    dailyPerGroup: null,
  },
  runningSince: null,
  nextRunAt: null,
  lastRunAt: null,
  runNowRequestedAt: null,
  runNowRequestId: null,
  createdAt: '',
  updatedAt: '',
  lastExecution: null,
  pendingCount: 0,
  nextSendAt: null,
} as unknown as IAutoOfferListItem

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

async function changeInput(input: HTMLInputElement, value: string): Promise<void> {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await flush()
}

describe('AutoOffersPage', () => {
  beforeEach(() => {
    vi.mocked(autoOfferApi.list).mockReset()
    vi.mocked(autoOfferApi.create).mockReset()
    vi.mocked(autoOfferApi.update).mockReset()
    vi.mocked(autoOfferApi.capabilities).mockReset()
    vi.mocked(planApi.getLimits).mockReset()
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(templateApi.getAll).mockReset()

    vi.mocked(autoOfferApi.list).mockResolvedValue({ items: [], activeCount: 0, maxActive: 2 })
    vi.mocked(autoOfferApi.create).mockResolvedValue(autoOffer)
    vi.mocked(autoOfferApi.update).mockResolvedValue(autoOffer)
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

  it('editar uma automação abre o assistente preenchido e salva as mudanças', async () => {
    vi.mocked(autoOfferApi.list).mockResolvedValue({ items: [autoOfferListItem], activeCount: 1, maxActive: 2 })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AutoOffersPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const listTab = [...container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')].find((item) =>
      item.textContent?.includes('Minhas automações'),
    )
    if (!listTab) throw new Error('Aba Minhas automações não encontrada')
    await click(listTab)

    const edit = container.querySelector<HTMLButtonElement>('button[aria-label="Editar Achadinhos diários"]')
    if (!edit) throw new Error('Botão Editar não encontrado')
    await click(edit)

    const nameInput = container.querySelector<HTMLInputElement>('input[aria-label="Nome da automação"]')
    if (!nameInput) throw new Error('Campo de nome não encontrado')
    expect(nameInput.value).toBe('Achadinhos diários')

    await changeInput(nameInput, 'Achadinhos atualizados')

    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Salvar alterações'))

    expect(autoOfferApi.update).toHaveBeenCalledWith(
      'auto-1',
      expect.objectContaining({ name: 'Achadinhos atualizados' }),
    )
    const activeTab = container.querySelector<HTMLButtonElement>('button[role="tab"][aria-selected="true"]')
    expect(activeTab?.textContent).toContain('Minhas automações')
    await unmount()
  })

  it('editar uma automação antiga, sem os campos novos, abre o assistente preenchido com os padrões', async () => {
    vi.mocked(autoOfferApi.list).mockResolvedValue({ items: [legacyAutoOffer], activeCount: 1, maxActive: 2 })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AutoOffersPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const listTab = [...container.querySelectorAll<HTMLButtonElement>('button[role="tab"]')].find((item) =>
      item.textContent?.includes('Minhas automações'),
    )
    if (!listTab) throw new Error('Aba Minhas automações não encontrada')
    await click(listTab)

    const edit = container.querySelector<HTMLButtonElement>('button[aria-label="Editar Automação antiga"]')
    if (!edit) throw new Error('Botão Editar não encontrado')
    await click(edit)

    const nameInput = container.querySelector<HTMLInputElement>('input[aria-label="Nome da automação"]')
    if (!nameInput) throw new Error('Campo de nome não encontrado')
    expect(nameInput.value).toBe('Automação antiga')

    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Continuar'))
    await click(buttonByText(container, 'Salvar alterações'))

    expect(autoOfferApi.update).toHaveBeenCalledWith(
      'auto-legacy',
      expect.objectContaining({
        templateIds: [],
        schedule: expect.objectContaining({
          daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
        }),
      }),
    )
    await unmount()
  })
})
