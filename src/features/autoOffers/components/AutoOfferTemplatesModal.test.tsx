import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { renderView, click } from '../../../test/render.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import AutoOfferTemplatesModal from './AutoOfferTemplatesModal.tsx'
import type { IAutoOffer } from '../../../types/autoOffer.ts'
import type { IMessageTemplate } from '../../../types/message.ts'

vi.mock('../../../services/autoOfferApi.ts', () => ({
  autoOfferApi: { update: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  templateApi: { getAll: vi.fn() },
}))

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

const AUTO_OFFER: IAutoOffer = {
  autoOfferId: 'ao-1',
  userId: 'u1',
  name: 'Achadinhos diários',
  enabled: true,
  categories: { canonical: ['eletronicos'], curated: [] },
  marketplaces: [],
  offersPerCategory: 3,
  oneCategoryPerCycle: false,
  criterion: 'discount',
  repeatDays: 7,
  whatsappAccountId: 'acc-1',
  groupIds: ['g1'],
  mentionAll: false,
  postToGroupStatus: false,
  templateId: 't1',
  templateIds: ['t1'],
  templateRotation: 'sequence',
  sendFormat: 'image',
  timezone: 'America/Sao_Paulo',
  schedule: {
    startDate: null,
    endDate: null,
    daysOfWeek: [],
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
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('AutoOfferTemplatesModal', () => {
  beforeEach(() => {
    vi.mocked(autoOfferApi.update).mockReset()
    vi.mocked(templateApi.getAll).mockReset()
    vi.mocked(templateApi.getAll).mockResolvedValue([
      template('t1', 'Template 1'),
      template('t2', 'Template 2'),
    ])
    vi.mocked(autoOfferApi.update).mockResolvedValue(AUTO_OFFER)
  })

  it('editar os templates de uma automação salva a lista e o modo escolhidos', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <QueryClientProvider client={client}>
        <AutoOfferTemplatesModal autoOffer={AUTO_OFFER} open onClose={onClose} />
        <Toaster />
      </QueryClientProvider>,
    )
    await flush()

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Escolha os templates"]')
    if (!trigger) throw new Error('Select de templates não encontrado')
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

    const save = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Salvar'),
    )
    if (!save) throw new Error('Botão Salvar não encontrado')
    await click(save)
    await flush()

    expect(autoOfferApi.update).toHaveBeenCalledWith('ao-1', {
      templateIds: ['t1', 't2'],
      templateRotation: 'random',
      sendFormat: 'image',
    })
    expect(document.body.textContent).toContain('Mensagem atualizada.')
    await unmount()
  })

  it('salvar a mensagem envia o formato escolhido', async () => {
    const onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const { container, unmount } = await renderView(
      <QueryClientProvider client={client}>
        <AutoOfferTemplatesModal autoOffer={AUTO_OFFER} open onClose={onClose} />
        <Toaster />
      </QueryClientProvider>,
    )
    await flush()

    expect(container.textContent).toContain('Mensagem')
    expect(container.textContent).toContain('Formato da oferta')

    const preview = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) =>
      button.textContent?.includes('Prévia do link'),
    )
    if (!preview) throw new Error('Opção Prévia do link não encontrada')
    await click(preview)

    const save = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Salvar'),
    )
    if (!save) throw new Error('Botão Salvar não encontrado')
    await click(save)
    await flush()

    expect(autoOfferApi.update).toHaveBeenCalledWith('ao-1', {
      templateIds: ['t1'],
      templateRotation: 'sequence',
      sendFormat: 'link_preview',
    })
    expect(document.body.textContent).toContain('Mensagem atualizada.')
    await unmount()
  })
})
