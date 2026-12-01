import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { couponApi } from '../../../services/couponApi.ts'
import SendProductModal from './SendProductModal.tsx'
import type { IMessageTemplate, IMessageView } from '../../../types/message.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { IProduct } from '../../../types/product.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn() },
  groupApi: { list: vi.fn(), stats: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  messageApi: { send: vi.fn(), schedule: vi.fn(), previewTargets: vi.fn() },
  templateApi: { getAll: vi.fn() },
}))

vi.mock('../../../services/couponApi.ts', () => ({
  couponApi: { compatible: vi.fn() },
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

const product: IProduct = {
  productId: 'product-1',
  userId: 'user-1',
  segmentId: null,
  marketplace: 'shopee',
  externalProductId: 'external-1',
  title: 'Fone Bluetooth',
  description: null,
  images: ['https://cdn.example.com/fone.jpg'],
  originalPrice: 15990,
  currentPrice: 9990,
  discountPercentage: 38,
  commissionPercent: null,
  commissionValue: null,
  currency: 'BRL',
  coupons: [],
  originalUrl: 'https://shopee.com.br/product/1/2',
  affiliateUrl: 'https://shopee.com.br/product/1/2?af=1',
  favorite: false,
  metadata: null,
  status: 'ACTIVE',
  version: 1,
  createdAt: '',
  updatedAt: '',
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

describe('SendProductModal', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(groupApi.stats).mockReset()
    vi.mocked(templateApi.getAll).mockReset()
    vi.mocked(couponApi.compatible).mockReset()
    vi.mocked(messageApi.send).mockReset()
    vi.mocked(messageApi.previewTargets).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([account])
    vi.mocked(groupApi.list).mockResolvedValue({
      items: [group],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    })
    vi.mocked(groupApi.stats).mockResolvedValue({
      totalGroups: 1,
      sendingActive: 1,
      sendingLimit: 10,
      monitoredActive: 0,
      monitoredLimit: 0,
    })
    vi.mocked(templateApi.getAll).mockResolvedValue([template])
    vi.mocked(couponApi.compatible).mockResolvedValue({ items: [], suggestedCouponId: null })
    vi.mocked(messageApi.send).mockResolvedValue(sentMessage)
  })

  it('envio de uma oferta sai no formato escolhido', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <SendProductModal product={product} onClose={onClose} />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const preview = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((item) =>
      item.textContent?.includes('Prévia do link'),
    )
    if (!preview) throw new Error('Opção Prévia do link não encontrada')
    await click(preview)

    await click(button(container, 'Enviar Agora'))
    await click(button(container, 'Confirmar envio imediato'))

    expect(messageApi.send).toHaveBeenCalledWith(
      expect.objectContaining({ sendFormat: 'link_preview', productId: 'product-1' }),
    )
    await unmount()
  })

  it('com "Postar também no status do grupo" ligado, o envio pede o status do grupo', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <SendProductModal product={product} onClose={onClose} />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const toggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Postar também no status do grupo"]',
    )
    if (!toggle) throw new Error('Toggle de status não encontrado')
    await click(toggle)

    await click(button(container, 'Enviar Agora'))
    await click(button(container, 'Confirmar envio imediato'))

    expect(messageApi.send).toHaveBeenCalledWith(
      expect.objectContaining({ postToGroupStatus: true }),
    )
    await unmount()
  })
})
