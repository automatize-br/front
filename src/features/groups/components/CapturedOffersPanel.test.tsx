import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView, click } from '../../../test/render.tsx'
import { groupApi } from '../../../services/whatsappApi.ts'
import CapturedOffersPanel from './CapturedOffersPanel.tsx'
import type { IMonitorCapturePage, IMonitorCaptureView } from '../../../types/monitorCapture.ts'
import type { IGroupView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  groupApi: { listCaptures: vi.fn() },
}))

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
    blockedKeywords: ['usado'],
    repeatWindowHours: 24,
    templateId: null,
    includeCoupon: true,
    autoOfferId: 'auto-offer-1',
    autoOfferName: 'Ofertas da manhã',
    lastCapturedAt: new Date(2026, 10, 18, 10, 0).toISOString(),
  },
}

const refusedCapture: IMonitorCaptureView = {
  captureId: 'capture-1',
  groupId: 'group-1',
  groupName: 'Grupo Alpha',
  createdAt: new Date(2026, 10, 18, 14, 0).toISOString(),
  outcome: 'refused',
  reason: 'BLOCKED_KEYWORD',
  reasonDetail: 'usado',
  textExcerpt: 'Oferta de fone usado por R$ 99',
  marketplace: 'shopee',
  title: null,
  image: null,
  price: 9990,
  originalPrice: 12990,
  autoOfferId: null,
  autoOfferName: null,
  scheduledAt: null,
  sentAt: null,
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPanel(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderView(
    <QueryClientProvider client={client}>
      <CapturedOffersPanel groups={[group]} groupId="" onGroupChange={() => undefined} />
    </QueryClientProvider>,
  )
}

describe('CapturedOffersPanel', () => {
  beforeEach(() => {
    vi.mocked(groupApi.listCaptures).mockReset()
  })

  it('a aba mostra a oferta recusada com o motivo e o trecho da mensagem', async () => {
    const page: IMonitorCapturePage = {
      items: [refusedCapture],
      total: 1,
      page: 1,
      limit: 20,
      summary: { captured: 1, sent: 0, waiting: 0, refused: 1 },
    }
    vi.mocked(groupApi.listCaptures).mockResolvedValue(page)
    const { container, unmount } = await renderPanel()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Oferta não aproveitada')
    expect(text).toContain('Recusada')
    expect(text).toContain('Tem a palavra bloqueada "usado"')
    expect(text).toContain('Oferta de fone usado por R$ 99')
    await unmount()
  })

  it('sem capturas no período mostra o aviso de vazio', async () => {
    vi.mocked(groupApi.listCaptures).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      summary: { captured: 0, sent: 0, waiting: 0, refused: 0 },
    })
    const { container, unmount } = await renderPanel()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Nenhuma oferta capturada no período')
    expect(text).toContain('Quando alguém postar um link de produto nos grupos monitorados, ele aparece aqui.')
    await unmount()
  })

  it('escolher Hoje busca só as capturas de hoje', async () => {
    vi.mocked(groupApi.listCaptures).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      summary: { captured: 0, sent: 0, waiting: 0, refused: 0 },
    })
    const { container, unmount } = await renderPanel()
    await flush()

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Período"]')
    if (!trigger) throw new Error('Filtro de período não encontrado')
    await click(trigger)

    const option = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
      item.textContent?.includes('Hoje'),
    )
    if (!option) throw new Error('Opção Hoje não encontrada')
    await click(option)
    await flush()

    expect(groupApi.listCaptures).toHaveBeenLastCalledWith(expect.objectContaining({ period: 'today' }))
    expect(vi.mocked(groupApi.listCaptures).mock.calls.at(-1)?.[0]).not.toHaveProperty('days')
    await unmount()
  })
})
