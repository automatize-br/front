import { useQuery } from '@tanstack/react-query'
import { TicketPercent } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../../components/ui/Button.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { couponApi } from '../../../services/couponApi.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { ICompatibleCoupons, ICoupon } from '../../../types/coupon.ts'
import { formatCouponBenefit } from '../couponFormat.ts'

// ============================================================================
// CouponPicker — cupom compatível com a oferta (sugerido ou escolhido) e
// resolução do valor a enviar para a API (undefined = automático).
// ============================================================================

function useCompatibleCoupons(productId: string) {
  return useQuery({
    queryKey: ['coupons', 'compatible', productId],
    queryFn: () => couponApi.compatible(productId),
    enabled: Boolean(productId),
  })
}

function effectiveCouponId(
  data: ICompatibleCoupons | undefined,
  value: string | null | undefined,
): string | null {
  if (!data || data.items.length === 0) return null
  if (value === undefined) {
    if (!data.suggestedCouponId) return null
    return data.items.some((item) => item.coupon.couponId === data.suggestedCouponId)
      ? data.suggestedCouponId
      : null
  }
  if (value === null) return null
  return data.items.some((item) => item.coupon.couponId === value) ? value : null
}

// eslint-disable-next-line react-refresh/only-export-components
export function useResolvedCoupon(
  productId: string,
  value: string | null | undefined,
): { couponId?: string | null } {
  const { data } = useCompatibleCoupons(productId)
  if (!data || data.items.length === 0) return {}
  return { couponId: effectiveCouponId(data, value) }
}

function couponHint(item: { coupon: ICoupon; confirmed: boolean; priceWithCouponCents: number | null }): string | undefined {
  if (item.priceWithCouponCents !== null) return `Com cupom: ${formatBRL(item.priceWithCouponCents)}`
  if (!item.confirmed) return 'Confirme se a oferta é desta loja'
  return undefined
}

export default function CouponPicker({
  productId,
  value,
  onChange,
}: {
  productId: string
  value: string | null | undefined
  onChange: (value: string | null) => void
}) {
  const { data, isLoading, isError, refetch } = useCompatibleCoupons(productId)
  const items = data?.items ?? []
  const effective = effectiveCouponId(data, value)
  const selected = items.find((item) => item.coupon.couponId === effective) ?? null
  const suggested =
    value === undefined && selected !== null && data?.suggestedCouponId === selected.coupon.couponId

  const options = [
    { value: 'none', label: 'Sem cupom' },
    ...items.map((item) => {
      const hint = couponHint(item)
      return {
        value: item.coupon.couponId,
        label: `${item.coupon.name} · ${formatCouponBenefit(item.coupon)}`,
        ...(hint ? { hint } : {}),
      }
    }),
  ]

  const summary = selected
    ? [
        selected.coupon.code ?? 'Resgate por link',
        formatCouponBenefit(selected.coupon),
        ...(selected.priceWithCouponCents !== null
          ? [`Com cupom: ${formatBRL(selected.priceWithCouponCents)}`]
          : []),
      ].join(' · ')
    : ''

  return (
    <div className="rounded-lg border border-line p-3">
      <div className="mb-2 flex items-center gap-1.5">
        <TicketPercent className="size-4 text-primary" aria-hidden />
        <span className="text-sm font-medium text-ink">Cupom</span>
      </div>

      {isLoading ? (
        <Skeleton className="h-11" />
      ) : isError ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">Não foi possível carregar os cupons.</p>
          <Button
            variant="outline"
            className="h-11 w-full sm:h-9 sm:w-auto"
            onClick={() => void refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">Nenhum cupom compatível com esta oferta.</p>
          <Link
            to="/coupons"
            className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline"
          >
            Cadastrar cupom
          </Link>
        </div>
      ) : (
        <>
          <Select
            aria-label="Cupom"
            className="w-full"
            value={effective ?? 'none'}
            onChange={(value) => onChange(value === 'none' ? null : value)}
            options={options}
          />
          {selected ? (
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="min-w-0 text-xs text-muted">
                {suggested ? <span className="mr-1 font-semibold text-primary">Sugerido</span> : null}
                {summary}
              </p>
              <Button
                variant="ghost"
                className="h-11 w-full shrink-0 whitespace-nowrap sm:h-9 sm:w-auto"
                onClick={() => onChange(null)}
              >
                Remover cupom
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
