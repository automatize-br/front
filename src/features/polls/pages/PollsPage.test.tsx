import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { messageApi } from '../../../services/messageApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { pollApi } from '../../../services/pollApi.ts'
import PollsPage from '../pages/PollsPage.tsx'
import type { IMessageView } from '../../../types/message.ts'
import type { IPollResults, IPollSummary } from '../../../types/poll.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { IPlanLimitsResponse } from '../../../types/user.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn() },
  groupApi: { list: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  messageApi: { send: vi.fn(), schedule: vi.fn() },
}))

vi.mock('../../../services/planApi.ts', () => ({
  planApi: { getLimits: vi.fn() },
}))

vi.mock('../../../services/pollApi.ts', () => ({
  pollApi: { list: vi.fn(), results: vi.fn() },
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
  monitoringEnabled: true,
  monitoringConfig: null,
}

const plan: IPlanLimitsResponse = {
  level: 'pro',
  limits: {
    segments: 10,
    whatsappConnections: 2,
    telegramConnections: 0,
    automations: 10,
    sendingGroups: 10,
    monitoringGroups: 10,
    aiMessagesPerDay: 100,
    dailyPerGroup: 100,
    messagesPerHour: 60,
    dailyUserTotal: 1000,
    minSendGapMinutes: 30,
    groupsPerSend: 10,
  },
}

const pollSummary: IPollSummary = {
  messageId: 'message-1',
  question: 'Qual oferta?',
  choices: ['A', 'B'],
  selectableCount: 1,
  status: 'SENT',
  scheduledAt: null,
  createdAt: new Date(2026, 10, 11, 14, 30).toISOString(),
  accountName: 'Conta 1',
  groupsCount: 1,
  sentGroups: 1,
  totalVoters: 3,
  totals: [
    { choice: 'A', votes: 2 },
    { choice: 'B', votes: 1 },
  ],
}

const pollResults: IPollResults = {
  ...pollSummary,
  groups: [
    {
      groupId: 'group-1',
      groupName: 'Grupo Alpha',
      executionStatus: 'SENT',
      totalVoters: 3,
      totals: [
        { choice: 'A', votes: 2 },
        { choice: 'B', votes: 1 },
      ],
    },
  ],
}

function message(): IMessageView {
  return {
    messageId: 'message-1',
    whatsappAccountId: 'account-1',
    groupIds: ['group-1'],
    groupNames: ['Grupo Alpha'],
    accountName: 'Conta 1',
    productId: null,
    productTitle: null,
    templateId: null,
    content: 'Qual oferta?',
    media: [],
    poll: { choices: ['A', 'B'], selectableCount: 1 },
    status: 'SENT',
    scheduledAt: null,
    timezone: 'America/Sao_Paulo',
    batchId: null,
    dispatched: true,
    dispatchedAt: new Date().toISOString(),
    sentAt: new Date().toISOString(),
    failureReason: null,
    summary: { total: 1, sent: 1, failed: 0, pending: 0, cancelled: 0 },
    createdAt: new Date().toISOString(),
  }
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPage(initialEntries: string[] = ['/polls']): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderView(
    <MemoryRouter initialEntries={initialEntries}>
      <QueryClientProvider client={client}>
        <PollsPage />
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

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function optionInput(container: HTMLElement, position: number): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(`input[aria-label="Opção ${position}"]`)
  if (!input) throw new Error(`Opção ${position} não encontrada`)
  return input
}

function buttonByLabel(container: HTMLElement, label: string): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!button) throw new Error(`Botão não encontrado: ${label}`)
  return button
}

function buttonByText(container: HTMLElement, label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!button) throw new Error(`Botão não encontrado: ${label}`)
  return button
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

async function fillValidForm(container: HTMLElement): Promise<void> {
  await type(optionInput(container, 1), 'A')
  await type(optionInput(container, 2), 'B')

  const question = container.querySelector<HTMLInputElement>('input[placeholder^="Ex.: Que tipo"]')
  if (!question) throw new Error('Campo de pergunta não encontrado')
  await type(question, 'Qual oferta?')

  await click(selectTrigger(container, 'Conexão de WhatsApp'))
  await click(selectOption(container, 'Conta 1'))

  const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (!checkbox) throw new Error('Grupo não encontrado')
  await click(checkbox)
}

describe('polls — PollsPage', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(messageApi.send).mockReset()
    vi.mocked(messageApi.schedule).mockReset()
    vi.mocked(planApi.getLimits).mockReset()
    vi.mocked(pollApi.list).mockReset()
    vi.mocked(pollApi.results).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([account])
    vi.mocked(groupApi.list).mockResolvedValue({
      items: [group],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    })
    vi.mocked(planApi.getLimits).mockResolvedValue(plan)
    vi.mocked(messageApi.send).mockResolvedValue(message())
    vi.mocked(messageApi.schedule).mockResolvedValue(message())
    vi.mocked(pollApi.list).mockResolvedValue([pollSummary])
    vi.mocked(pollApi.results).mockResolvedValue(pollResults)
  })

  it('abre a aba Resultados pela URL e volta para a criação', async () => {
    const { container, unmount } = await renderPage(['/polls?aba=resultados'])
    await flush()

    expect(container.textContent).toContain('Enquetes enviadas')
    expect(container.textContent).toContain('Qual oferta?')
    const resultsTab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((tab) =>
      tab.textContent?.includes('Resultados'),
    )
    expect(resultsTab?.getAttribute('aria-selected')).toBe('true')

    await click(buttonByText(container, 'Criar enquete'))
    expect(container.querySelectorAll('input[aria-label^="Opção "]')).toHaveLength(2)
    await unmount()
  })

  it('começa com 2 opções e remoção desabilitada', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(container.querySelectorAll('input[aria-label^="Opção "]')).toHaveLength(2)
    expect(buttonByLabel(container, 'Remover opção 1').disabled).toBe(true)
    expect(buttonByLabel(container, 'Remover opção 2').disabled).toBe(true)
    await unmount()
  })

  it('desabilita Adicionar opção ao chegar em 12', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    for (let index = 0; index < 10; index += 1) {
      await click(buttonByText(container, 'Adicionar opção'))
    }

    expect(container.querySelectorAll('input[aria-label^="Opção "]')).toHaveLength(12)
    expect(buttonByText(container, 'Adicionar opção').disabled).toBe(true)
    await unmount()
  })

  it('move opções para cima e para baixo', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    await type(optionInput(container, 1), 'A')
    await type(optionInput(container, 2), 'B')

    await click(buttonByLabel(container, 'Mover opção 2 para cima'))
    expect(optionInput(container, 1).value).toBe('B')
    expect(optionInput(container, 2).value).toBe('A')

    await click(buttonByLabel(container, 'Mover opção 1 para baixo'))
    expect(optionInput(container, 1).value).toBe('A')
    expect(optionInput(container, 2).value).toBe('B')
    await unmount()
  })

  it('remove uma opção mantendo as demais', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    await type(optionInput(container, 1), 'A')
    await type(optionInput(container, 2), 'B')
    await click(buttonByText(container, 'Adicionar opção'))
    await type(optionInput(container, 3), 'C')
    await click(buttonByLabel(container, 'Remover opção 2'))

    expect(container.querySelectorAll('input[aria-label^="Opção "]')).toHaveLength(2)
    expect(optionInput(container, 1).value).toBe('A')
    expect(optionInput(container, 2).value).toBe('C')
    await unmount()
  })

  it('mostra a instrução de múltipla escolha na prévia ao ligar o toggle', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(container.textContent).toContain('Selecione uma opção')
    await click(buttonByLabel(container, 'Permitir várias respostas'))
    expect(container.textContent).toContain('Selecione uma ou mais opções')
    await unmount()
  })

  it('avisa sobre opções repetidas', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    await type(optionInput(container, 1), 'Oferta')
    await type(optionInput(container, 2), ' oferta ')
    expect(container.textContent).toContain('Há opções repetidas')
    await unmount()
  })

  it('envia a enquete com o payload exato após confirmar', async () => {
    const { container, unmount } = await renderPage()
    await flush()
    await fillValidForm(container)

    await click(buttonByText(container, 'Enviar agora'))
    expect(container.textContent).toContain('Confirmar envio da enquete')
    await click(buttonByText(container, 'Confirmar envio'))

    expect(messageApi.send).toHaveBeenCalledWith({
      whatsappAccountId: 'account-1',
      groupIds: ['group-1'],
      poll: {
        question: 'Qual oferta?',
        choices: ['A', 'B'],
        multiple: false,
      },
    })

    const resultsTab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((tab) =>
      tab.textContent?.includes('Resultados'),
    )
    expect(resultsTab?.getAttribute('aria-selected')).toBe('true')
    expect(container.textContent).toContain('Enquetes enviadas')
    await unmount()
  })

  it('agenda a enquete com a data em ISO', async () => {
    const { container, unmount } = await renderPage()
    await flush()
    await fillValidForm(container)

    const dateInput = container.querySelector<HTMLInputElement>('input[type="datetime-local"]')
    if (!dateInput) throw new Error('Campo de data não encontrado')
    await type(dateInput, '2026-11-12T15:30')
    await click(buttonByText(container, 'Agendar enquete'))

    expect(messageApi.schedule).toHaveBeenCalledWith({
      whatsappAccountId: 'account-1',
      groupIds: ['group-1'],
      poll: {
        question: 'Qual oferta?',
        choices: ['A', 'B'],
        multiple: false,
      },
      scheduledAt: new Date('2026-11-12T15:30').toISOString(),
    })
    await unmount()
  })
})
