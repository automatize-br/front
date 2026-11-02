import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { planApi } from '../../../services/planApi.ts'
import { formatDate } from '../../../utils/format.ts'
import { isSendLimitReached } from './sendLimit.ts'

// ============================================================================
// Aviso de LIMITE DE ENVIOS do plano — INFORMATIVO, nunca bloqueante.
//
// A busca/coleta/salvamento de ofertas NÃO depende do teto de disparos: o
// cliente pode continuar garimpando e organizando suas ofertas mesmo depois de
// bater o limite. Este aviso só deixa claro por que o ENVIO está parado e
// quando ele volta (meia-noite), sem esconder nenhuma tela ou opção.
//
// Fonte: GET /plan-limits (`usage.sendsToday`, `usage.dailyUserTotal`,
// `usage.resetAt`) — nada é hardcoded no front.
// ============================================================================

export default function SendLimitBanner({ className = '', context = 'search' }: { className?: string; context?: 'search' | 'automation' }) {
  const { data } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const usage = data?.usage
  if (!usage || !isSendLimitReached(usage)) return null

  const reset = usage.resetAt ? formatDate(usage.resetAt) : null
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning ${className}`.trim()}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">
          Limite de {usage.dailyUserTotal} envios por dia atingido ({usage.sendsToday} usados).
        </p>
        <p className="mt-0.5">
          Só os <strong>envios</strong> ficam pausados{reset ? ` até ${reset}` : ''}
          {context === 'automation'
            ? ' — suas automações continuam salvas e voltam a enviar sozinhas depois disso.'
            : ' — buscar, salvar e organizar suas ofertas continua liberado.'}
        </p>
      </div>
    </div>
  )
}
