import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Layers, RotateCcw, XCircle } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { batchApi, messageApi, scheduleApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IMessageView, MessageStatus } from '../../../types/message.ts'

// ============================================================================
// Agendamentos — mensagens SCHEDULED (cancelar) + histórico de envios
// (status por mensagem e resumo de execuções; retry nas falhas).
// ============================================================================

const STATUS_BADGES: Record<MessageStatus, { label: string; variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral' }> = {
  DRAFT: { label: 'Rascunho', variant: 'neutral' },
  SCHEDULED: { label: 'Agendada', variant: 'info' },
  PROCESSING: { label: 'Enviando', variant: 'warning' },
  SENT: { label: 'Enviada', variant: 'success' },
  FAILED: { label: 'Falhou', variant: 'danger' },
  CANCELLED: { label: 'Cancelada', variant: 'neutral' },
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

function contentLabel(message: IMessageView): string {
  const label =
    message.productTitle ?? (message.content.length > 48 ? `${message.content.slice(0, 48)}…` : message.content)
  return message.poll ? `Enquete: ${label}` : label
}

export default function SchedulesPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'scheduled' | 'batches' | 'history'>('scheduled')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<'selected' | 'all' | null>(null)

  const { data: scheduled, isLoading: loadingScheduled } = useQuery({
    queryKey: ['schedules'],
    queryFn: scheduleApi.list,
  })
  const { data: batches, isLoading: loadingBatches, isError: batchesError } = useQuery({
    queryKey: ['batches'],
    queryFn: () => batchApi.list(20),
    enabled: tab === 'batches',
  })
  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ['messages'],
    queryFn: () => messageApi.list({ limit: 30 }),
    enabled: tab === 'history',
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['schedules'] })
    void queryClient.invalidateQueries({ queryKey: ['messages'] })
    void queryClient.invalidateQueries({ queryKey: ['batches'] })
  }

  const cancelBatch = useMutation({
    mutationFn: (batchId: string) => batchApi.cancel(batchId),
    onSuccess: (result) => {
      invalidate()
      toast.success(`Lote cancelado — ${result.cancelled} agendamento(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const cancel = useMutation({
    mutationFn: (messageId: string) => scheduleApi.cancel(messageId),
    onSuccess: () => {
      invalidate()
      toast.success('Agendamento cancelado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const retry = useMutation({
    mutationFn: (messageId: string) => scheduleApi.retry(messageId),
    onSuccess: (message) => {
      invalidate()
      toast.success(`Reenvio concluído — ${message.summary.sent} grupo(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const scheduledItems = scheduled?.items ?? []
  const batchItems = batches?.batches ?? []
  const selectedIds = scheduledItems
    .filter((message) => selected.has(message.messageId))
    .map((message) => message.messageId)
  const allSelected = scheduledItems.length > 0 && selectedIds.length === scheduledItems.length
  const someSelected = selectedIds.length > 0 && !allSelected
  const scheduledTotal = scheduled?.total ?? scheduledItems.length

  function toggleSelect(messageId: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(messageId)) next.delete(messageId)
      else next.add(messageId)
      return next
    })
  }

  function toggleSelectAll() {
    setSelected(allSelected ? new Set() : new Set(scheduledItems.map((message) => message.messageId)))
  }

  function clearSelection() {
    setSelected(new Set())
  }

  const cancelSelected = useMutation({
    mutationFn: (ids: string[]) => scheduleApi.cancelMany(ids),
    onSuccess: (result, ids) => {
      invalidate()
      clearSelection()
      setConfirm(null)
      if (result.cancelled < ids.length) {
        toast.success(
          `${result.cancelled} de ${ids.length} agendamento(s) cancelado(s). Os outros já estavam sendo enviados.`,
        )
      } else {
        toast.success(`${result.cancelled} agendamento(s) cancelado(s).`)
      }
    },
    onError: (error) => {
      invalidate()
      setConfirm(null)
      toast.error(toApiError(error).message)
    },
  })

  const cancelAll = useMutation({
    mutationFn: () => scheduleApi.cancelAll(),
    onSuccess: (result) => {
      invalidate()
      clearSelection()
      setConfirm(null)
      toast.success(`${result.cancelled} agendamento(s) cancelado(s).`)
    },
    onError: (error) => {
      invalidate()
      setConfirm(null)
      toast.error(toApiError(error).message)
    },
  })

  const bulkPending = cancelSelected.isPending || cancelAll.isPending

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Agendamentos</h1>
        <p className="mt-1 text-sm text-muted">
          Mensagens agendadas são disparadas automaticamente pelo servidor no horário definido.
        </p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Seções de agendamentos" className="flex rounded-lg border border-line bg-surface p-1 text-sm font-semibold w-fit">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scheduled'}
          className={`rounded-md px-4 py-1.5 ${tab === 'scheduled' ? 'bg-primary text-white' : 'text-muted hover:bg-hover'}`}
          onClick={() => setTab('scheduled')}
        >
          Agendadas ({scheduledItems.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'batches'}
          className={`rounded-md px-4 py-1.5 ${tab === 'batches' ? 'bg-primary text-white' : 'text-muted hover:bg-hover'}`}
          onClick={() => setTab('batches')}
        >
          Lotes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={`rounded-md px-4 py-1.5 ${tab === 'history' ? 'bg-primary text-white' : 'text-muted hover:bg-hover'}`}
          onClick={() => setTab('history')}
        >
          Histórico
        </button>
      </div>

      {tab === 'scheduled' ? (
        <Card className="overflow-hidden">
          {loadingScheduled ? (
            <div className="space-y-2 p-6">
              <div className="h-10 animate-pulse rounded bg-hover" />
              <div className="h-10 animate-pulse rounded bg-hover" />
            </div>
          ) : scheduledItems.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-12 text-center">
              <CalendarClock className="size-8 text-muted" aria-hidden />
              <p className="text-sm font-bold text-ink">Nenhum agendamento programado</p>
              <p className="max-w-sm text-sm text-muted">
                Agende disparos pela tela Enviar Mensagens ou pelo modal "Enviar Produto" no catálogo.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2 border-b border-line py-2 pl-2 pr-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex min-h-11 cursor-pointer items-center">
                  <span className="flex size-11 items-center justify-center">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={allSelected}
                      ref={(element) => {
                        if (element) element.indeterminate = someSelected
                      }}
                      onChange={toggleSelectAll}
                      disabled={bulkPending}
                    />
                  </span>
                  <span role="status" aria-live="polite" className="text-sm font-medium text-ink">
                    {selectedIds.length === 0 ? 'Selecionar todos' : `${selectedIds.length} selecionado(s)`}
                  </span>
                </label>
                <div className="flex gap-2 pl-2 sm:pl-0">
                  {selectedIds.length === 0 ? (
                    <Button
                      variant="outline"
                      className="border-danger text-danger hover:bg-danger/5 max-sm:h-11 w-full sm:w-auto"
                      disabled={bulkPending}
                      onClick={() => setConfirm('all')}
                    >
                      <XCircle className="size-3.5" aria-hidden />
                      Cancelar todos
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        className="max-sm:h-11"
                        onClick={clearSelection}
                        disabled={bulkPending}
                      >
                        Limpar
                      </Button>
                      <Button
                        variant="outline"
                        className="border-danger text-danger hover:bg-danger/5 max-sm:h-11 flex-1 whitespace-nowrap sm:flex-none"
                        disabled={bulkPending}
                        onClick={() => setConfirm('selected')}
                      >
                        <XCircle className="size-3.5" aria-hidden />
                        Cancelar selecionados
                      </Button>
                    </>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted">
                      <th className="w-12 py-1 pl-2 pr-0">
                        <span className="sr-only">Selecionar</span>
                      </th>
                      <th className="px-4 py-3 font-semibold">Mensagem / Produto</th>
                      <th className="px-4 py-3 font-semibold">Grupos</th>
                      <th className="px-4 py-3 font-semibold">Conta</th>
                      <th className="px-4 py-3 font-semibold">Execução</th>
                      <th className="px-4 py-3 text-right font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduledItems.map((message) => (
                      <tr
                        key={message.messageId}
                        className={`border-b border-line/60 last:border-0 ${
                          selected.has(message.messageId) ? 'bg-primary/5' : ''
                        }`}
                      >
                        <td className="py-0 pl-2 pr-0">
                          <label className="flex size-11 cursor-pointer items-center justify-center">
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              aria-label={`Selecionar ${contentLabel(message)}`}
                              checked={selected.has(message.messageId)}
                              onChange={() => toggleSelect(message.messageId)}
                              disabled={bulkPending}
                            />
                          </label>
                        </td>
                        <td className="max-w-56 px-4 py-3">
                          <p className="truncate font-medium text-ink" title={message.content}>
                            {contentLabel(message)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {message.groupNames.slice(0, 2).join(', ')}
                          {message.groupNames.length > 2 ? ` +${message.groupNames.length - 2}` : ''}
                        </td>
                        <td className="px-4 py-3 text-muted">{message.accountName}</td>
                        <td className="px-4 py-3 font-medium text-ink">{formatDateTime(message.scheduledAt)}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            <Button
                              size="md"
                              variant="outline"
                              className="border-danger text-danger hover:bg-danger/5"
                              loading={cancel.isPending && cancel.variables === message.messageId}
                              disabled={bulkPending}
                              onClick={() => cancel.mutate(message.messageId)}
                            >
                              <XCircle className="size-3.5" aria-hidden />
                              Cancelar
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      ) : tab === 'batches' ? (
        <Card className="overflow-hidden">
          {loadingBatches ? (
            <div className="space-y-2 p-6">
              <div className="h-10 animate-pulse rounded bg-hover" />
              <div className="h-10 animate-pulse rounded bg-hover" />
            </div>
          ) : batchesError ? (
            <p className="p-12 text-center text-sm text-danger">Não foi possível carregar os lotes. Tente novamente.</p>
          ) : batchItems.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-12 text-center">
              <Layers className="size-8 text-muted" aria-hidden />
              <p className="text-sm font-bold text-ink">Nenhum lote ainda</p>
              <p className="max-w-sm text-sm text-muted">
                Selecione ofertas em "Minhas ofertas" e use "Enviar em lote".
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Lote</th>
                  <th className="px-4 py-3 font-semibold">Ofertas</th>
                  <th className="px-4 py-3 font-semibold">Progresso</th>
                  <th className="px-4 py-3 font-semibold">Período</th>
                  <th className="px-4 py-3 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {batchItems.map((batch) => (
                  <tr key={batch.batchId} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-muted">{batch.batchId.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-ink">{batch.total}</td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {batch.scheduled > 0 ? `⏳ ${batch.scheduled} · ` : ''}✓ {batch.sent} · ✗ {batch.failed}
                      {batch.cancelled > 0 ? ` · ⊘ ${batch.cancelled}` : ''}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatDateTime(batch.firstScheduledAt ?? batch.createdAt)}
                      {batch.lastScheduledAt && batch.lastScheduledAt !== batch.firstScheduledAt
                        ? ` → ${formatDateTime(batch.lastScheduledAt)}`
                        : ''}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {batch.scheduled > 0 ? (
                          <Button
                            size="md"
                            variant="outline"
                            className="border-danger text-danger hover:bg-danger/5"
                            loading={cancelBatch.isPending && cancelBatch.variables === batch.batchId}
                            onClick={() => cancelBatch.mutate(batch.batchId)}
                          >
                            <XCircle className="size-3.5" aria-hidden />
                            Cancelar lote
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {loadingHistory ? (
            <div className="space-y-2 p-6">
              <div className="h-10 animate-pulse rounded bg-hover" />
            </div>
          ) : !history || history.items.length === 0 ? (
            <p className="p-12 text-center text-sm text-muted">Nenhuma mensagem enviada ainda.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Mensagem / Produto</th>
                  <th className="px-4 py-3 font-semibold">Grupos</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Entregas</th>
                  <th className="px-4 py-3 font-semibold">Quando</th>
                  <th className="px-4 py-3 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((message) => {
                  const badge = STATUS_BADGES[message.status]
                  return (
                    <tr key={message.messageId} className="border-b border-line/60 last:border-0">
                      <td className="max-w-56 px-4 py-3">
                        <p className="truncate font-medium text-ink" title={message.content}>
                          {contentLabel(message)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {message.summary.total} grupo(s)
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          {message.status === 'SCHEDULED' && !message.dispatched ? (
                            <span className="text-[11px] text-warning">não executado</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        ✓ {message.summary.sent} · ✗ {message.summary.failed}
                        {message.summary.pending > 0 ? ` · ⏳ ${message.summary.pending}` : ''}
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDateTime(message.sentAt ?? message.scheduledAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          {message.summary.failed > 0 && (
                            <Button size="md" variant="outline" loading={retry.isPending} onClick={() => retry.mutate(message.messageId)}>
                              <RotateCcw className="size-3.5" aria-hidden />
                              Reenviar falhas
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <AlertDialog
        open={confirm !== null}
        title={confirm === 'all' ? 'Cancelar todos os agendamentos?' : `Cancelar ${selectedIds.length} agendamento(s)?`}
        description={
          confirm === 'all'
            ? `${scheduledTotal} envio(s) agendado(s) vão ser cancelados${
                scheduledTotal > scheduledItems.length ? ', inclusive os que não aparecem na lista' : ''
              }. As Ofertas automáticas não são afetadas. Isso não pode ser desfeito.`
            : 'Esses envios não vão mais acontecer. Isso não pode ser desfeito.'
        }
        confirmLabel={confirm === 'all' ? 'Cancelar todos' : 'Cancelar selecionados'}
        cancelLabel="Voltar"
        variant="danger"
        loading={bulkPending}
        onConfirm={() => {
          if (confirm === 'selected') cancelSelected.mutate(selectedIds)
          else if (confirm === 'all') cancelAll.mutate()
        }}
        onClose={() => setConfirm(null)}
      />
    </div>
  )
}
