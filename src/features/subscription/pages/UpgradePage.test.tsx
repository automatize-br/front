import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { planApi } from '../../../services/planApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import UpgradePage from './UpgradePage.tsx'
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

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPage(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderView(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <UpgradePage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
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

describe('subscription — UpgradePage', () => {
  beforeEach(() => {
    vi.mocked(planApi.getPlans).mockReset()
    useAuthenticationStore.setState({ user: { userId: 'user-1', level: 'plus' } as IUser })
  })

  it('a tela de planos mostra os mensais em cima e os anuais embaixo', async () => {
    vi.mocked(planApi.getPlans).mockResolvedValue([
      makePlan({
        planId: 'plan-ultra-anual',
        name: 'Plano Ultra Anual',
        nickname: 'ultra-anual',
        interval: 'year',
        priceCents: 99990,
        order: 6,
        highlight: true,
      }),
      makePlan({
        planId: 'plan-plus-mensal',
        name: 'Plano Plus Mensal',
        nickname: 'plus',
        interval: 'month',
        priceCents: 4990,
        order: 1,
      }),
      makePlan({
        planId: 'plan-prime-anual',
        name: 'Plano Prime Anual',
        nickname: 'prime-anual',
        interval: 'year',
        priceCents: 59990,
        order: 5,
      }),
      makePlan({
        planId: 'plan-ultra-mensal',
        name: 'Plano Ultra Mensal',
        nickname: 'ultra',
        interval: 'month',
        priceCents: 9990,
        order: 3,
      }),
    ])

    const { container, unmount } = await renderPage()
    await flush()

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
})
