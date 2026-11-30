import { useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../../components/ui/Badge.tsx'
import Card from '../../../components/ui/Card.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { AlertTriangle, Eraser, FileText, Pencil, Trash2 } from 'lucide-react'
import AutoOfferTemplatesModal from './AutoOfferTemplatesModal.tsx'
import type { IAutoOfferListItem } from '../../../types/autoOffer.ts'
import { OFFER_CRITERIA_LABELS } from '../../../types/autoOffer.ts'
import { categoryLabel, lastExecutionBadge, lastExecutionMessage, shortDateTime } from '../helpers.ts'

// ============================================================================
// AutoOfferRow — linha da lista "Minhas automações": toggle on/off, resumo,
// badge da ÚLTIMA execução, "Próxima" e AÇÕES (limpar / excluir).
// Dumb component: recebe callbacks.
// ============================================================================

interface AutoOfferRowProps {
  autoOffer: IAutoOfferListItem
  activeCount: number
  maxActive: number
  togglePending: boolean
  clearPending: boolean
  removePending: boolean
  oneCategoryPending: boolean
  onToggle: (enabled: boolean) => void
  onToggleOneCategory: (enabled: boolean) => void
  onEdit: () => void
  onClear: () => void
  onDelete: () => void
}

export default function AutoOfferRow({
  autoOffer,
  activeCount,
  maxActive,
  togglePending,
  clearPending,
  removePending,
  oneCategoryPending,
  onToggle,
  onToggleOneCategory,
  onEdit,
  onClear,
  onDelete,
}: AutoOfferRowProps) {
  const last = autoOffer.lastExecution
  const statusBadge = last ? lastExecutionBadge(last) : null
  // Motivo real (ex.: "Conecte a Shopee com App ID e a Senha da API").
  const lastMessage = last ? lastExecutionMessage(last) : null
  const hasRequest = Boolean(autoOffer.runNowRequestedAt)
  const preparing = hasRequest
  const categories = [...(autoOffer.categories.canonical ?? []), ...(autoOffer.categories.curated ?? [])]
  const templateCount = (autoOffer.templateIds ?? []).length
  const [templatesOpen, setTemplatesOpen] = useState(false)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Toggle
          checked={autoOffer.enabled}
          disabled={togglePending || (!autoOffer.enabled && activeCount >= maxActive)}
          onChange={(checked) => onToggle(checked)}
          label={`Ativar ${autoOffer.name}`}
          title={
            !autoOffer.enabled && activeCount >= maxActive
              ? 'Limite de automações ativas do seu plano — não é limite de envios por grupo'
              : undefined
          }
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{autoOffer.name}</p>
          <p className="text-xs text-muted">
            {categories.map(categoryLabel).join(', ') || '—'}
            {' · '}
            {autoOffer.oneCategoryPerCycle
              ? `1 nicho por rodada · ${autoOffer.offersPerCategory} ofertas`
              : `${autoOffer.offersPerCategory} por categoria`}
            {' · '}
            {autoOffer.groupIds.length} grupo(s)
            {' · '}
            Prioriza: {OFFER_CRITERIA_LABELS[autoOffer.criterion] ?? autoOffer.criterion}
            {templateCount >= 2 ? (
              <>
                {' · '}
                {templateCount} templates ({autoOffer.templateRotation === 'random' ? 'aleatório' : 'em sequência'})
              </>
            ) : null}
            {autoOffer.sendFormat === 'link_preview' ? (
              <>
                {' · '}
                prévia do link
              </>
            ) : null}
          </p>
          <p className="mt-0.5 text-[11px] text-muted" data-testid="schedule-line">
            {autoOffer.pendingCount > 0 ? (
              <>
                Fila: {autoOffer.pendingCount} {autoOffer.pendingCount === 1 ? 'mensagem pendente' : 'mensagens pendentes'}
                {autoOffer.nextSendAt ? ` · próximo envio ${shortDateTime(autoOffer.nextSendAt)}` : ''}
                {' · '}
              </>
            ) : null}
            {/* "Próxima" é o próximo CICLO DE BUSCA — antes o cliente lia isso
                como "a automação mudou meu horário" (caso de 25/11/2026). */}
            Próxima busca: {shortDateTime(autoOffer.nextRunAt)}
          </p>
          <div className="mt-1.5 flex items-center gap-2" data-testid="one-category-toggle">
            <Toggle
              checked={autoOffer.oneCategoryPerCycle}
              disabled={oneCategoryPending}
              onChange={onToggleOneCategory}
              label={`1 nicho por rodada em ${autoOffer.name}`}
              title="Cada rodada envia ofertas de um único nicho, em rodízio entre os selecionados"
            />
            <span className="text-[11px] text-muted">1 nicho por rodada</span>
          </div>
          {lastMessage ? (
            <p
              data-testid="execution-message"
              className={`mt-1 flex flex-wrap items-start gap-1 text-[11px] font-medium ${
                lastMessage.tone === 'danger' ? 'text-danger' : 'text-warning'
              }`}
            >
              <AlertTriangle className="mt-px size-3 shrink-0" aria-hidden />
              <span className="min-w-0">{lastMessage.text}</span>
              {lastMessage.action ? (
                <Link
                  to={lastMessage.action.to}
                  data-testid="execution-action"
                  className="ml-1 shrink-0 underline underline-offset-2 hover:opacity-80"
                >
                  {lastMessage.action.label}
                </Link>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {preparing ? (
          <Badge variant="info">Preparando disparo…</Badge>
        ) : (
          statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        )}
        <Badge variant={autoOffer.enabled ? 'success' : 'neutral'}>{autoOffer.enabled ? 'Ativa' : 'Inativa'}</Badge>
        <button
          type="button"
          title="Editar"
          aria-label={`Editar ${autoOffer.name}`}
          data-testid={`edit:${autoOffer.autoOfferId}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onEdit}
        >
          <Pencil className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          title="Mensagem"
          aria-label={`Mensagem de ${autoOffer.name}`}
          data-testid={`templates:${autoOffer.autoOfferId}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => setTemplatesOpen(true)}
        >
          <FileText className="size-4" aria-hidden />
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
      {templatesOpen ? (
        <AutoOfferTemplatesModal autoOffer={autoOffer} open onClose={() => setTemplatesOpen(false)} />
      ) : null}
    </div>
  )
}

/** ListaWrap — o Card com divisórias (para reuso do teste e do page). */
export function AutoOfferList({ children }: { children: React.ReactNode }) {
  return <Card className="divide-y divide-line">{children}</Card>
}
