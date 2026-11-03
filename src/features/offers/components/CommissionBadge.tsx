import type { IProduct } from '../../../types/product.ts'
import { commissionLabel, commissionOf, commissionValueOf } from './commission.ts'

type CommissionSource = Pick<IProduct, 'commissionPercent' | 'commissionValue'>

/**
 * Selo compacto usado no card de "Minhas ofertas" (tela INTERNA — DEC-010).
 *
 * `showUnknown`: quando a plataforma NÃO informa a comissão, mostra
 * "Comissão não informada" em tom de aviso. Não afirmamos "sem comissão"
 * porque o dado ausente não prova que o retorno é zero — o link de afiliado
 * continua valendo. Serve para o afiliado decidir antes de disparar.
 */
export default function CommissionBadge({
  product,
  priceCents = null,
  showUnknown = false,
  className = '',
}: {
  product: CommissionSource
  /** Preço em centavos — usado só para estimar o R$ quando a taxa vem sozinha. */
  priceCents?: number | null
  showUnknown?: boolean
  className?: string
}) {
  const known = commissionOf(product)
  if (!known) {
    if (!showUnknown) return null
    return (
      <span
        className={`w-fit whitespace-nowrap rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-bold text-warning ${className}`.trim()}
        title="A plataforma não informou a comissão deste produto. O link de afiliado continua funcionando, mas o retorno por venda é desconhecido."
      >
        Comissão não informada
      </span>
    )
  }
  return (
    <span
      className={`w-fit whitespace-nowrap rounded-md bg-success/10 px-1.5 py-0.5 text-[11px] font-bold text-success ${className}`.trim()}
      title="Comissão por venda informada pela plataforma"
    >
      Comissão{' '}
      {commissionLabel({
        commissionPercent: product.commissionPercent,
        commissionValue: product.commissionValue ?? commissionValueOf(priceCents, product.commissionPercent),
      })}
    </span>
  )
}
