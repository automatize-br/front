import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { renderView } from '../../../test/render.tsx'
import { groupApi } from '../../../services/whatsappApi.ts'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import MonitoringConfigSheet from './MonitoringConfigSheet.tsx'
import type { IGroupView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  groupApi: { saveMonitoringConfig: vi.fn() },
}))

vi.mock('../../../services/autoOfferApi.ts', () => ({
  autoOfferApi: { list: vi.fn() },
}))

vi.mock('../../../services/messageApi.ts', () => ({
  templateApi: { getAll: vi.fn() },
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
  monitoringEnabled: false,
  monitoringConfig: null,
}

function savedGroup(monitoringEnabled: boolean): IGroupView {
  return {
    ...group,
    monitoringEnabled,
    monitoringConfig: {
      marketplaces: ['shopee'],
      requiredKeywords: [],
      blockedKeywords: [],
      repeatWindowHours: 24,
      templateId: null,
      includeCoupon: true,
      autoOfferId: 'auto-offer-1',
      autoOfferName: 'Ofertas da manhã',
      lastCapturedAt: null,
    },
  }
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

async function renderSheet(onClose = vi.fn()): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return renderView(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <MonitoringConfigSheet group={group} open onClose={onClose} />
        <Toaster />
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

describe('MonitoringConfigSheet', () => {
  beforeEach(() => {
    vi.mocked(groupApi.saveMonitoringConfig).mockReset()
    vi.mocked(autoOfferApi.list).mockReset()
    vi.mocked(templateApi.getAll).mockReset()

    vi.mocked(autoOfferApi.list).mockResolvedValue({ items: [], activeCount: 0, maxActive: 0 })
    vi.mocked(templateApi.getAll).mockResolvedValue([])
  })

  it('primeira configuração avisa que a captura foi ativada', async () => {
    vi.mocked(groupApi.saveMonitoringConfig).mockResolvedValue(savedGroup(true))
    const { container, unmount } = await renderSheet()
    await flush()

    const shopee = [...container.querySelectorAll<HTMLLabelElement>('label')].find((label) =>
      label.textContent?.includes('Shopee'),
    )
    if (!shopee) throw new Error('Loja Shopee não encontrada')
    const checkbox = shopee.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (!checkbox) throw new Error('Checkbox da Shopee não encontrado')
    await click(checkbox)

    const save = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Salvar configuração'),
    )
    if (!save) throw new Error('Botão Salvar configuração não encontrado')
    await click(save)

    expect(document.body.textContent).toContain('Configuração salva e captura ativada.')
    await unmount()
  })

  it('primeira configuração avisa quando o plano deixou a captura desligada', async () => {
    vi.mocked(groupApi.saveMonitoringConfig).mockResolvedValue(savedGroup(false))
    const { container, unmount } = await renderSheet()
    await flush()

    const shopee = [...container.querySelectorAll<HTMLLabelElement>('label')].find((label) =>
      label.textContent?.includes('Shopee'),
    )
    if (!shopee) throw new Error('Loja Shopee não encontrada')
    const checkbox = shopee.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (!checkbox) throw new Error('Checkbox da Shopee não encontrado')
    await click(checkbox)

    const save = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Salvar configuração'),
    )
    if (!save) throw new Error('Botão Salvar configuração não encontrado')
    await click(save)

    expect(document.body.textContent).toContain(
      'Configuração salva. A captura ficou desligada porque o seu plano atingiu o limite de grupos monitorados.',
    )
    await unmount()
  })
})
