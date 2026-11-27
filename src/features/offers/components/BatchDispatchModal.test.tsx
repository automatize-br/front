import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { renderView, click } from '../../../test/render.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import BatchDispatchModal from './BatchDispatchModal.tsx'
import type { IMessageTemplate } from '../../../types/message.ts'
import type { IGroupStats, IWhatsappAccountView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn() },
  groupApi: { list: vi.fn(), stats: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  messageApi: { dispatchBatch: vi.fn(), previewBatch: vi.fn() },
  templateApi: { getAll: vi.fn() },
}))

const ACCOUNT: IWhatsappAccountView = {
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

const STATS: IGroupStats = {
  totalGroups: 1,
  sendingActive: 1,
  sendingLimit: 10,
  monitoredActive: 0,
  monitoredLimit: 0,
}

function template(templateId: string, name: string): IMessageTemplate {
  return {
    templateId,
    name,
    marketplace: null,
    content: 'Oferta {{product.name}}',
    useAi: false,
    active: true,
    isSystem: false,
    isPublic: false,
    isOwner: true,
    createdAt: '',
    updatedAt: '',
  }
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('BatchDispatchModal', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.list).mockReset()
    vi.mocked(groupApi.stats).mockReset()
    vi.mocked(templateApi.getAll).mockReset()
    vi.mocked(messageApi.previewBatch).mockReset()
    vi.mocked(messageApi.dispatchBatch).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([ACCOUNT])
    vi.mocked(groupApi.stats).mockResolvedValue(STATS)
    vi.mocked(groupApi.list).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100, totalPages: 1 })
    vi.mocked(templateApi.getAll).mockResolvedValue([
      template('t1', 'Template 1'),
      template('t2', 'Template 2'),
    ])
    vi.mocked(messageApi.previewBatch).mockResolvedValue({
      mode: 'now',
      seed: null,
      windowStart: null,
      times: [],
    })
    vi.mocked(messageApi.dispatchBatch).mockResolvedValue({
      batchId: 'batch-1',
      mode: 'now',
      messages: [],
      failed: [],
    })
  })

  it('enviar ofertas com dois modelos em ordem aleatória manda o rodízio escolhido', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <BatchDispatchModal productIds={['p1', 'p2']} onClose={onClose} />
          <Toaster />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Modelos da mensagem"]')
    if (!trigger) throw new Error('Select de modelos não encontrado')
    await click(trigger)
    await flush()

    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
      item.textContent?.includes('Template 2'),
    )
    if (!option) throw new Error('Template 2 não encontrado')
    await click(option)
    await flush()

    const random = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) =>
      button.textContent?.includes('Aleatório'),
    )
    if (!random) throw new Error('Opção Aleatório não encontrada')
    await click(random)

    const send = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Enviar agora'),
    )
    if (!send) throw new Error('Botão Enviar agora não encontrado')
    await click(send)
    await flush()

    expect(messageApi.dispatchBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        templateId: 't1',
        templateIds: ['t1', 't2'],
        templateRotation: 'random',
      }),
    )
    await unmount()
  })

  it('disparo com prévia do link envia o formato escolhido', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <BatchDispatchModal productIds={['p1']} onClose={onClose} />
          <Toaster />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const preview = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) =>
      button.textContent?.includes('Prévia do link'),
    )
    if (!preview) throw new Error('Opção Prévia do link não encontrada')
    await click(preview)

    const send = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Enviar agora'),
    )
    if (!send) throw new Error('Botão Enviar agora não encontrado')
    await click(send)
    await flush()

    expect(messageApi.dispatchBatch).toHaveBeenCalledWith(
      expect.objectContaining({ sendFormat: 'link_preview' }),
    )
    await unmount()
  })

  it('com "Postar também no status do grupo" ligado, o envio pede o status do grupo', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <BatchDispatchModal productIds={['p1']} onClose={onClose} />
          <Toaster />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    await flush()

    const toggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Postar também no status do grupo"]',
    )
    if (!toggle) throw new Error('Toggle de status não encontrado')
    await click(toggle)
    await flush()

    const send = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Enviar agora'),
    )
    if (!send) throw new Error('Botão Enviar agora não encontrado')
    await click(send)
    await flush()

    expect(messageApi.dispatchBatch).toHaveBeenCalledWith(
      expect.objectContaining({ postToGroupStatus: true }),
    )
    await unmount()
  })
})
