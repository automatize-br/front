import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { renderView, click } from '../../../test/render.tsx'
import CouponPicker, { useResolvedCoupon } from './CouponPicker.tsx'
import { couponApi } from '../../../services/couponApi.ts'
import type { ICompatibleCoupons, ICoupon } from '../../../types/coupon.ts'

// ============================================================================
// TESTES DE COMPONENTE — CouponPicker (sugestão, troca, remoção e resolução).
// ============================================================================

vi.mock('../../../services/couponApi.ts', () => ({
  couponApi: { compatible: vi.fn() },
}))

function couponFixture(overrides: Partial<ICoupon> = {}): ICoupon {
  return {
    couponId: 'c1',
    marketplace: 'shopee',
    name: 'Cupom A',
    benefitType: 'discount',
    discountType: 'percent',
    discountValue: 10,
    maxDiscountCents: 3000,
    redeemType: 'code',
    code: 'A10',
    redeemUrl: null,
    scopeType: 'all',
    scopeStores: [],
    scopeProducts: [],
    scopeCategories: [],
    minPurchaseCents: null,
    startsAt: null,
    endsAt: null,
    paused: false,
    suggestInOffers: true,
    includeInAutomations: false,
    autoOfferIds: [],
    status: 'active',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }
}

const C1 = couponFixture()
const C2 = couponFixture({
  couponId: 'c2',
  name: 'Cupom B',
  discountValue: 15,
  maxDiscountCents: null,
  code: 'B15',
})

const COMPATIBLE: ICompatibleCoupons = {
  suggestedCouponId: 'c1',
  items: [
    { coupon: C1, confirmed: true, priceWithCouponCents: 18691 },
    { coupon: C2, confirmed: true, priceWithCouponCents: null },
  ],
}

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function Harness({ initialValue }: { initialValue: string | null | undefined }) {
  const [value, setValue] = useState<string | null | undefined>(initialValue)
  const resolved = useResolvedCoupon('p1', value)
  return (
    <>
      <CouponPicker productId="p1" value={value} onChange={setValue} />
      <div data-testid="resolved">{JSON.stringify(resolved)}</div>
      <div data-testid="value">{value === undefined ? 'undefined' : String(value)}</div>
    </>
  )
}

async function renderPicker(initialValue: string | null | undefined) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = await renderView(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <Harness initialValue={initialValue} />
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await flush()
  return result
}

describe('coupons — CouponPicker', () => {
  beforeEach(() => {
    vi.mocked(couponApi.compatible).mockReset()
    vi.mocked(couponApi.compatible).mockResolvedValue(COMPATIBLE)
  })

  it('mostra o cupom sugerido quando value é undefined', async () => {
    const { container, unmount } = await renderPicker(undefined)
    expect(container.textContent).toContain('Sugerido')
    expect(container.textContent).toContain('Cupom A')
    expect(container.querySelector('[data-testid="resolved"]')?.textContent).toBe('{"couponId":"c1"}')
    await unmount()
  })

  it('trocar o cupom atualiza o valor resolvido', async () => {
    const { container, unmount } = await renderPicker(undefined)
    await click(container.querySelector<HTMLButtonElement>('button[aria-label="Cupom"]')!)
    const option = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((element) =>
      element.textContent?.includes('Cupom B'),
    )!
    await click(option)

    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('c2')
    expect(container.querySelector('[data-testid="resolved"]')?.textContent).toBe('{"couponId":"c2"}')
    await unmount()
  })

  it('remover o cupom resolve para null', async () => {
    const { container, unmount } = await renderPicker('c1')
    const remove = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Remover cupom'),
    )!
    await click(remove)

    expect(container.querySelector('[data-testid="value"]')?.textContent).toBe('null')
    expect(container.querySelector('[data-testid="resolved"]')?.textContent).toBe('{"couponId":null}')
    await unmount()
  })

  it('sem itens: objeto vazio e link para cadastrar', async () => {
    vi.mocked(couponApi.compatible).mockResolvedValue({ suggestedCouponId: null, items: [] })
    const { container, unmount } = await renderPicker(undefined)
    expect(container.textContent).toContain('Nenhum cupom compatível com esta oferta.')
    expect(container.querySelector<HTMLAnchorElement>('a[href="/coupons"]')?.textContent).toContain('Cadastrar cupom')
    expect(container.querySelector('[data-testid="resolved"]')?.textContent).toBe('{}')
    await unmount()
  })

  it('cupom escolhido que sumiu da lista vira "Sem cupom" e resolve null', async () => {
    vi.mocked(couponApi.compatible).mockResolvedValue({
      suggestedCouponId: null,
      items: [{ coupon: C2, confirmed: true, priceWithCouponCents: null }],
    })
    const { container, unmount } = await renderPicker('c1')
    expect(container.textContent).toContain('Sem cupom')
    expect(container.querySelector('[data-testid="resolved"]')?.textContent).toBe('{"couponId":null}')
    await unmount()
  })
})
