import Badge from '../../../components/ui/Badge.tsx'
import Card from '../../../components/ui/Card.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { Eraser, Play, Trash2 } from 'lucide-react'
import type { IAutoOfferListItem } from '../../../types/autoOffer.ts'
import { categoryLabel, lastExecutionBadge, shortDateTime } from '../helpers.ts'

// ============================================================================
// AutoOfferRow — linha da lista "Minhas automações": toggle on/off, resumo,
// badge da ÚLTIMA execução, "Próxima" e AÇÕES (executar agora / limpar /
// excluir). Dumb component: recebe callbacks.
// ============================================================================

interface AutoOfferRowProps {
  autoOffer: IAutoOfferListItem
  activeCount: number
  maxActive: number
  togglePending: boolean
  runPending: boolean
  runExpired?: boolean
  clearPending: boolean
  removePending: boolean
  onToggle: (enabled: boolean) => void
  onRun: () => void
  onClear: () => void
  onDelete: () => void
}

export default function AutoOfferRow({
  autoOffer,
  activeCount,
  maxActive,
  togglePending,
  runPending,
  runExpired = false,
  clearPending,
  removePending,
  onToggle,
  onRun,
  onClear,
  onDelete,
}: AutoOfferRowProps) {
  const last = autoOffer.lastExecution
  const statusBadge = last ? lastExecutionBadge(last) : null
  const hasRequest = Boolean(autoOffer.runNowRequestedAt)
  const requestExpired = hasRequest && runExpired
  const preparing = hasRequest && !requestExpired
  const categories = [...(autoOffer.categories.canonical ?? []), ...(autoOffer.categories.curated ?? [])]

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Toggle
          checked={autoOffer.enabled}
          disabled={togglePending || (!autoOffer.enabled && activeCount >= maxActive)}
          onChange={(checked) => onToggle(checked)}
          label={`Ativar ${autoOffer.name}`}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{autoOffer.name}</p>
          <p className="text-xs text-muted">
            {categories.map(categoryLabel).join(', ') || '—'}
            {' · '}
            {autoOffer.offersPerCategory} por categoria · {autoOffer.groupIds.length} grupo(s)
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            Próxima: {shortDateTime(autoOffer.nextRunAt)}
            {autoOffer.enabled && activeCount >= maxActive ? ' · teto de ativas atingido' : ''}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        {preparing ? (
          <Badge variant="info">Preparando disparo…</Badge>
        ) : requestExpired ? (
          <Badge variant="warning">Disparo pendente</Badge>
        ) : (
          statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        )}
        <Badge variant={autoOffer.enabled ? 'success' : 'neutral'}>{autoOffer.enabled ? 'Ativa' : 'Inativa'}</Badge>
        <button
          type="button"
          title={preparing ? 'Disparo em preparação' : requestExpired ? 'Disparo pendente — tentar novamente' : 'Executar agora'}
          aria-label={`Executar agora ${autoOffer.name}`}
          disabled={!autoOffer.enabled || runPending || preparing}
          data-testid={`run:${autoOffer.autoOfferId}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onRun}
        >
          <Play className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          title="Limpar ofertas salvas"
          aria-label={`Limpar ofertas salvas de ${autoOffer.name}`}
          disabled={clearPending}
          data-testid={`clear:${autoOffer.autoOfferId}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onClear}
        >
          <Eraser className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          title="Excluir"
          aria-label={`Excluir ${autoOffer.name}`}
          disabled={removePending}
          data-testid={`delete:${autoOffer.autoOfferId}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** ListaWrap — o Card com divisórias (para reuso do teste e do page). */
export function AutoOfferList({ children }: { children: React.ReactNode }) {
  return <Card className="divide-y divide-line">{children}</Card>
}
