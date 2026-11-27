import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { productApi } from '../../../services/productApi.ts'
import { couponApi } from '../../../services/couponApi.ts'
import { planApi } from '../../../services/planApi.ts'
import MessagesPage from './MessagesPage.tsx'
import type { IMessageTemplate, IMessageView } from '../../../types/message.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { IPlanLimitsResponse } from '../../../types/user.ts'
import type { IProduct } from '../../../types/product.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn() },
  groupApi: { list: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  messageApi: { preview: vi.fn(), send: vi.fn(), schedule: vi.fn() },
  templateApi: { getAll: vi.fn() },
}))

vi.mock('../../../services/productApi.ts', () => ({
  productApi: { getAll: vi.fn() },
}))

vi.mock('../../../services/couponApi.ts', () => ({
  couponApi: { getAll: vi.fn(), compatible: vi.fn() },
}))

vi.mock('../../../services/planApi.ts', () => ({
  planApi: { getLimits: vi.fn() },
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

const template: IMessageTemplate = {
  templateId: 'template-1',
  name: 'Template 1',
  marketplace: 'shopee',
  content: 'Oferta {{product.name}}',
  useAi: false,
  active: true,
  isSystem: false,
  isPublic: false,
  isOwner: true,
  createdAt: '',
  updatedAt: '',
}

const product = {
  productId: 'product-1',
  title: 'Produto 1',
  marketplace: 'shopee',
  currentPrice: 9900,
  originalPrice: 12900,
  images: [],
} as unknown as IProduct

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
}

const sentMessage = {
  summary: { total: 1, sent: 1, failed: 0, pending: 0, cancelled: 0 },
} as IMessageView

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

function button(container: HTMLElement, label: string): HTMLButtonElement {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!found) throw new Error(`Botão não encontrado: ${label}`)
  return found
}

function selectTrigger(container: HTMLElement, selector: string): HTMLButtonElement {
  const trigger = container.querySelector<HTMLButtonElement>(selector)
  if (!trigger) throw new Error(`Select não encontrado: ${selector}`)
  return trigger
}

function selectOption(label: string): HTMLElement {
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!option) throw new Error(`Opção não encontrada: ${label}`)
  return option
}

describe('MessagesPage', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(messageApi.send).mockReset()
    vi.mocked(templateApi.getAll).mockReset()
    vi.mocked(productApi.getAll).mockReset()
    vi.mocked(couponApi.getAll).mockReset()
    vi.mocked(couponApi.compatible).mockReset()
    vi.mocked(planApi.getLimits).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([account])
    vi.mocked(groupApi.list).mockResolvedValue({
      items: [group],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    })
    vi.mocked(templateApi.getAll).mockResolvedValue([template])
    vi.mocked(productApi.getAll).mockResolvedValue({
      items: [product],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    })
    vi.mocked(couponApi.getAll).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 0,
    })
    vi.mocked(couponApi.compatible).mockResolvedValue({ items: [], suggestedCouponId: null })
    vi.mocked(planApi.getLimits).mockResolvedValue(plan)
    vi.mocked(messageApi.send).mockResolvedValue(sentMessage)
  })

  it('envio manual com produto envia o formato de oferta escolhido', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <MessagesPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    await click(selectTrigger(container, 'button[aria-label="Conta WhatsApp"]'))
    await click(selectOption('Conta 1'))
    await click(selectTrigger(container, '#composer-template'))
    await click(selectOption('Template 1'))
    await click(selectTrigger(container, '#composer-product'))
    await click(selectOption('Produto 1'))

    const preview = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((item) =>
      item.textContent?.includes('Prévia do link'),
    )
    if (!preview) throw new Error('Opção Prévia do link não encontrada')
    await click(preview)

    await click(button(container, 'Enviar Agora'))
    await click(button(container, 'Confirmar envio'))

    expect(messageApi.send).toHaveBeenCalledWith(expect.objectContaining({ sendFormat: 'link_preview' }))
    await unmount()
  })

  it('com "Postar também no status do grupo" ligado, o envio pede o status do grupo', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <MessagesPage />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    await click(selectTrigger(container, 'button[aria-label="Conta WhatsApp"]'))
    await click(selectOption('Conta 1'))

    const toggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Postar também no status do grupo"]',
    )
    if (!toggle) throw new Error('Toggle de status não encontrado')
    await click(toggle)

    await click(selectTrigger(container, '#composer-template'))
    await click(selectOption('Template 1'))
    await click(selectTrigger(container, '#composer-product'))
    await click(selectOption('Produto 1'))

    await click(button(container, 'Enviar Agora'))
    await click(button(container, 'Confirmar envio'))

    expect(messageApi.send).toHaveBeenCalledWith(
      expect.objectContaining({ postToGroupStatus: true }),
    )
    await unmount()
  })
})
