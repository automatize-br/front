import type { IProduct } from '../../../types/product.ts'
import { commissionLabel, commissionOf } from './commission.ts'

type CommissionSource = Pick<IProduct, 'commissionPercent' | 'commissionValue'>

/** Selo compacto usado no card de "Minhas ofertas" (tela INTERNA — DEC-010). */
export default function CommissionBadge({
  product,
  className = '',
}: {
  product: CommissionSource
  className?: string
}) {
  if (!commissionOf(product)) return null
  return (
    <span
      className={`w-fit whitespace-nowrap rounded-md bg-success/10 px-1.5 py-0.5 text-[11px] font-bold text-success ${className}`.trim()}
      title="Comissão por venda informada pela plataforma"
    >
      Comissão {commissionLabel(product)}
    </span>
  )
}
