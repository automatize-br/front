import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { planApi } from '../../../services/planApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import UpgradeModal from './UpgradeModal.tsx'
import type { IPlan, IPlanLimits } from '../../../types/plan.ts'
import type { IUser } from '../../../types/user.ts'

vi.mock('../../../services/planApi.ts', () => ({
  planApi: { getPlans: vi.fn() },
}))

const baseLimits: IPlanLimits = {
  segments: 0,
  whatsappConnections: 1,
  telegramConnections: 0,
  automations: 0,
  sendingGroups: 1,
  monitoringGroups: 1,
  aiMessagesPerDay: 0,
  dailyPerGroup: 0,
  messagesPerHour: 0,
}

function makePlan(overrides: Partial<IPlan>): IPlan {
  return {
    planId: 'plan-base',
    name: 'Plano',
    nickname: 'base',
    description: null,
    active: true,
    isSubscription: true,
    priceCents: 4990,
    currency: 'BRL',
    interval: 'month',
    checkoutUrl: 'https://pay.example.com/plano',
    limits: baseLimits,
    features: [],
    highlight: false,
    order: 0,
    externalProductId: null,
    externalPriceId: null,
    perfectpayProductId: null,
    perfectpayPlanCode: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  }
}

const currentPlan = makePlan({
  planId: 'plan-plus',
  name: 'Plano Plus',
  nickname: 'plus',
  order: 1,
  limits: { ...baseLimits, pollsEnabled: true },
})

const basicPlan = makePlan({
  planId: 'plan-basic',
  name: 'Plano Básico',
  nickname: 'basic',
  order: 0,
  highlight: true,
  limits: { ...baseLimits },
})

const primePlan = makePlan({
  planId: 'plan-prime',
  name: 'Plano Prime',
  nickname: 'prime',
  order: 2,
  limits: { ...baseLimits, pollsEnabled: true },
})

const ultraPlan = makePlan({
  planId: 'plan-ultra',
  name: 'Plano Ultra',
  nickname: 'ultra',
  order: 3,
  limits: { ...baseLimits, pollsEnabled: false },
})

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{location.pathname}</span>
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderModal(): Promise<{ container: HTMLElement; unmount: () => void; onClose: ReturnType<typeof vi.fn> }> {
  const onClose = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { container, unmount } = await renderView(
    <MemoryRouter initialEntries={['/whatsapp']}>
      <QueryClientProvider client={client}>
        <UpgradeModal open onClose={onClose} featureLabel="Enquetes" feature="polls" />
        <LocationProbe />
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await flush()
  return { container, unmount, onClose }
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}

function expectTextOrder(container: HTMLElement, labels: string[]): void {
  const text = container.textContent ?? ''
  let previous = -1
  for (const label of labels) {
    const index = text.indexOf(label)
    expect(index).toBeGreaterThan(previous)
    previous = index
  }
}

describe('subscription — UpgradeModal', () => {
  beforeEach(() => {
    vi.mocked(planApi.getPlans).mockReset()
    vi.mocked(planApi.getPlans).mockResolvedValue([currentPlan, basicPlan, primePlan, ultraPlan])
    useAuthenticationStore.setState({ user: { userId: 'user-1', level: 'plus' } as IUser })
  })

  it('mostra só os planos que liberam o recurso bloqueado, sem o plano atual', async () => {
    const { container, unmount } = await renderModal()

    const text = container.textContent ?? ''
    expect(text).toContain('Enquetes não está no seu plano')
    expect(text).toContain('Plano Prime')
    expect(text).toContain('Plano Básico')
    expect(text).not.toContain('Plano Ultra')
    expect(text).not.toContain('Plano Plus')
    await unmount()
  })

  it('o popup mostra os planos mensais antes dos anuais', async () => {
    useAuthenticationStore.setState({ user: { userId: 'user-1', level: 'none' } as IUser })
    vi.mocked(planApi.getPlans).mockResolvedValue([
      makePlan({
        planId: 'plan-ultra-anual',
        name: 'Plano Ultra Anual',
        nickname: 'ultra-anual',
        interval: 'year',
        priceCents: 99990,
        order: 6,
        highlight: true,
        limits: { ...baseLimits, pollsEnabled: true },
      }),
      makePlan({
        planId: 'plan-plus-mensal',
        name: 'Plano Plus Mensal',
        nickname: 'plus',
        interval: 'month',
        priceCents: 4990,
        order: 1,
        limits: { ...baseLimits, pollsEnabled: true },
      }),
      makePlan({
        planId: 'plan-prime-anual',
        name: 'Plano Prime Anual',
        nickname: 'prime-anual',
        interval: 'year',
        priceCents: 59990,
        order: 5,
        limits: { ...baseLimits, pollsEnabled: true },
      }),
      makePlan({
        planId: 'plan-ultra-mensal',
        name: 'Plano Ultra Mensal',
        nickname: 'ultra',
        interval: 'month',
        priceCents: 9990,
        order: 3,
        limits: { ...baseLimits, pollsEnabled: true },
      }),
    ])

    const { container, unmount } = await renderModal()

    expectTextOrder(container, [
      'Planos mensais',
      'Plano Plus Mensal',
      'Plano Ultra Mensal',
      'Planos anuais',
      'Plano Prime Anual',
      'Plano Ultra Anual',
    ])
    await unmount()
  })

  it('Ver todos os planos leva para a página de planos e fecha o popup', async () => {
    const { container, unmount, onClose } = await renderModal()

    const link = [...container.querySelectorAll('a')].find((item) =>
      item.textContent?.includes('Ver todos os planos'),
    )
    if (!link) throw new Error('Link Ver todos os planos não encontrado')

    await click(link)

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe('/planos')
    await unmount()
  })
})
