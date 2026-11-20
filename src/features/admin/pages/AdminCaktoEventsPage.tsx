import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Copy, Eye, RefreshCw, RotateCcw, Trash2, Webhook } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { caktoEventApi } from '../../../services/caktoEventApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { CAKTO_EVENT_LABELS, CAKTO_EVENT_OPTIONS, type CaktoEventStatus } from '../../../types/caktoEvent.ts'

// ============================================================================
// Logs do webhook da Cakto (admin).
//
// Objetivo (dono, 19/11/2026): acompanhar TUDO o que chega, validar os payloads
// e as ocorrências, reprocessar falhas e EXCLUIR (1, vários ou todos) para não
// acumular. A lista atualiza sozinha a cada 10s.
// ============================================================================

const PAGE_SIZE = 50

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos os status' },
  { value: 'RECEIVED', label: 'Recebido' },
  { value: 'PROCESSING', label: 'Processando' },
  { value: 'PROCESSED', label: 'Processado' },
  { value: 'IGNORED', label: 'Ignorado' },
  { value: 'FAILED', label: 'Falhou' },
]

const STATUS_BADGE: Record<CaktoEventStatus, { variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral'; label: string }> = {
  RECEIVED: { variant: 'info', label: 'Recebido' },
  PROCESSING: { variant: 'info', label: 'Processando' },
  PROCESSED: { variant: 'success', label: 'Processado' },
  IGNORED: { variant: 'warning', label: 'Ignorado' },
  FAILED: { variant: 'danger', label: 'Falhou' },
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })
}

export default function AdminCaktoEventsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<string>('all')
  const [event, setEvent] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detailId, setDetailId] = useState<string | null>(null)

  const query = useMemo(
    () => ({
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      ...(status !== 'all' ? { status: status as CaktoEventStatus } : {}),
      ...(event !== 'all' ? { event } : {}),
      ...(search.trim() ? { q: search.trim() } : {}),
    }),
    [status, event, search, page],
  )

  const listQuery = useQuery({
    queryKey: ['cakto-events', query],
    queryFn: () => caktoEventApi.list(query),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  })

  const detailQuery = useQuery({
    queryKey: ['cakto-event', detailId],
    queryFn: () => caktoEventApi.get(detailId as string),
    enabled: Boolean(detailId),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['cakto-events'] })
    void queryClient.invalidateQueries({ queryKey: ['cakto-event'] })
  }

  const retry = useMutation({
    mutationFn: (id: string) => caktoEventApi.retry(id),
    onSuccess: () => {
      invalidate()
      toast.success('Evento reenfileirado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const removeOne = useMutation({
    mutationFn: (id: string) => caktoEventApi.remove(id),
    onSuccess: () => {
      invalidate()
      toast.success('Log excluído.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const removeMany = useMutation({
    mutationFn: (payload: { ids?: string[]; all?: boolean; status?: string; event?: string; q?: string; olderThanDays?: number }) =>
      caktoEventApi.removeMany(payload),
    onSuccess: (deleted) => {
      setSelected(new Set())
      setDetailId(null)
      invalidate()
      toast.success(`${deleted} log(s) excluído(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0
  const hasMore = listQuery.data?.hasMore ?? false
  const retentionDays = listQuery.data?.retentionDays ?? 0
  const allVisibleSelected = items.length > 0 && items.every((item) => selected.has(item.caktoEventId))

  const toggleAll = () => {
    setSelected((current) => {
      const next = new Set(current)
      if (allVisibleSelected) {
        for (const item of items) next.delete(item.caktoEventId)
      } else {
        for (const item of items) next.add(item.caktoEventId)
      }
      return next
    })
  }

  const toggleOne = (id: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const applyFilters = () => {
    setPage(0)
    setSelected(new Set())
  }

  const deleteFiltered = () => {
    const filters = {
      ...(status !== 'all' ? { status } : {}),
      ...(event !== 'all' ? { event } : {}),
      ...(search.trim() ? { q: search.trim() } : {}),
    }
    if (Object.keys(filters).length === 0) {
      toast.error('Aplique um filtro antes de excluir (ou use "Excluir TODOS").')
      return
    }
    if (!window.confirm('Excluir TODOS os logs que casam com os filtros atuais?')) return
    removeMany.mutate(filters)
  }

  const deleteAll = () => {
    if (!window.confirm('Excluir TODOS os logs do webhook da Cakto? Esta ação não pode ser desfeita.')) return
    removeMany.mutate({ all: true })
  }

  const detail = detailQuery.data

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
            <Webhook className="size-5 text-primary" aria-hidden />
            Logs do webhook (Cakto)
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Todo evento que chega em <code>/api/v1/integrations/cakto</code> fica registrado aqui com o payload
            recebido. Use para validar ocorrências, reprocessar falhas e excluir o que não precisar mais.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void listQuery.refetch()} loading={listQuery.isFetching}>
            <RefreshCw className="size-4" aria-hidden />
            Atualizar
          </Button>
          <Button variant="ghost" className="text-danger" onClick={deleteAll} disabled={removeMany.isPending}>
            <Trash2 className="size-4" aria-hidden />
            Excluir todos
          </Button>
        </div>
      </div>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div className="w-44">
          <Select
            label="Status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(value) => {
              setStatus(value)
              applyFilters()
            }}
          />
        </div>
        <div className="w-56">
          <Select
            label="Evento"
            options={[{ value: 'all', label: 'Todos os eventos' }, ...CAKTO_EVENT_OPTIONS]}
            value={event}
            onChange={(value) => {
              setEvent(value)
              applyFilters()
            }}
            searchable
          />
        </div>
        <div className="min-w-[220px] flex-1">
          <InputField
            label="Buscar"
            placeholder="pedido, e-mail ou evento"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyFilters()
            }}
          />
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setStatus('all')
            setEvent('all')
            setSearch('')
            applyFilters()
          }}
        >
          Limpar
        </Button>
        <Button variant="outline" onClick={deleteFiltered} disabled={removeMany.isPending}>
          Excluir filtrados
        </Button>
        {retentionDays > 0 && (
          <Button
            variant="outline"
            disabled={removeMany.isPending}
            onClick={() => {
              if (!window.confirm(`Excluir todos os logs com mais de ${retentionDays} dias?`)) return
              removeMany.mutate({ olderThanDays: retentionDays })
            }}
          >
            Excluir +{retentionDays} dias
          </Button>
        )}
      </Card>

      {retentionDays > 0 && (
        <p className="text-xs text-muted">
          Expurgo automático ligado: logs com mais de <strong>{retentionDays} dias</strong> são apagados
          diariamente. Use o botão acima para antecipar.
        </p>
      )}

      {selected.size > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/40 bg-primary/5 p-3">
          <span className="text-sm font-medium text-ink">{selected.size} log(s) selecionado(s)</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setSelected(new Set())}>
              Limpar seleção
            </Button>
            <Button
              variant="danger"
              loading={removeMany.isPending}
              onClick={() => {
                if (!window.confirm(`Excluir ${selected.size} log(s) selecionado(s)?`)) return
                removeMany.mutate({ ids: [...selected] })
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              Excluir selecionados
            </Button>
          </div>
        </Card>
      )}

      {listQuery.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Webhook}
          title="Nenhum evento registrado"
          description="Assim que a Cakto entregar um webhook, o evento aparece aqui automaticamente."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os logs da página"
                    checked={allVisibleSelected}
                    onChange={toggleAll}
                  />
                </th>
                <th className="px-4 py-3 text-left">Recebido</th>
                <th className="px-4 py-3 text-left">Evento</th>
                <th className="px-4 py-3 text-left">Pedido</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Cliente / produto</th>
                <th className="px-4 py-3 text-left">Erro</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.caktoEventId} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <input
                      type="checkbox"
                      aria-label={`Selecionar evento ${item.caktoEventId}`}
                      checked={selected.has(item.caktoEventId)}
                      onChange={() => toggleOne(item.caktoEventId)}
                    />
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-xs text-ink">{formatDateTime(item.receivedAt)}</span>
                    {item.processedAt && (
                      <p className="text-[11px] text-muted">proc. {formatDateTime(item.processedAt)}</p>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-sm text-ink">{CAKTO_EVENT_LABELS[item.event] ?? item.event}</span>
                    <p className="font-mono text-[11px] text-muted">{item.event}</p>
                  </td>
                  <td className={tableCellClass}>
                    <span className="font-mono text-xs text-ink">{item.orderId ?? '—'}</span>
                    {item.summary.orderStatus && (
                      <p className="text-[11px] text-muted">pedido: {item.summary.orderStatus}</p>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={STATUS_BADGE[item.status]?.variant ?? 'neutral'}>
                      {STATUS_BADGE[item.status]?.label ?? item.status}
                    </Badge>
                    {item.needsReview && (
                      <p className="mt-1 text-[11px] text-warning">revisão manual</p>
                    )}
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-xs text-ink">{item.summary.email ?? '—'}</span>
                    <p className="text-[11px] text-muted">
                      {item.summary.productName ?? '—'}
                      {item.summary.amount !== null ? ` · R$ ${item.summary.amount.toFixed(2).replace('.', ',')}` : ''}
                    </p>
                  </td>
                  <td className={tableCellClass}>
                    <span className="line-clamp-2 text-xs text-danger">{item.error ?? ''}</span>
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label="Ver payload"
                        className="rounded-lg p-2 text-muted hover:bg-hover hover:text-ink"
                        onClick={() => setDetailId(item.caktoEventId)}
                      >
                        <Eye className="size-4" aria-hidden />
                      </button>
                      {(item.status === 'FAILED' || item.needsReview) && (
                        <button
                          type="button"
                          aria-label="Reprocessar evento"
                          className="rounded-lg p-2 text-muted hover:bg-hover hover:text-ink"
                          onClick={() => retry.mutate(item.caktoEventId)}
                        >
                          <RotateCcw className="size-4" aria-hidden />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Excluir log"
                        className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger"
                        onClick={() => {
                          if (window.confirm('Excluir este log?')) removeOne.mutate(item.caktoEventId)
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {total === 0 ? '0' : `${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + items.length}`} de {total}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>
            Anterior
          </Button>
          <Button variant="outline" disabled={!hasMore} onClick={() => setPage((value) => value + 1)}>
            Próxima
          </Button>
        </div>
      </div>

      <Modal
        open={Boolean(detailId)}
        title="Payload do evento"
        description={detail ? `${detail.event} · ${detail.orderId ?? 'sem pedido'}` : undefined}
        onClose={() => setDetailId(null)}
        className="max-w-3xl"
      >
        {detailQuery.isLoading || !detail ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <p><span className="text-muted">Status:</span> {detail.status}</p>
              <p><span className="text-muted">Recebido:</span> {formatDateTime(detail.receivedAt)}</p>
              <p><span className="text-muted">Tentativas:</span> {detail.attempts} (falhas: {detail.failureCount})</p>
              <p><span className="text-muted">Assinatura:</span> <span className="font-mono">{detail.signatureHash ?? '—'}</span></p>
              {detail.error && <p className="sm:col-span-2"><span className="text-muted">Erro:</span> {detail.error}</p>}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Payload (allowlist)</h3>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  onClick={() => void navigator.clipboard.writeText(JSON.stringify(detail.payload, null, 2))}
                >
                  <Copy className="size-3" aria-hidden /> copiar
                </button>
              </div>
              <pre className="max-h-64 overflow-auto rounded-lg border border-line bg-hover/40 p-3 text-[11px] text-ink">
                {JSON.stringify(detail.payload, null, 2)}
              </pre>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Recebido (sanitizado — sem cartão/documento)
                </h3>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  onClick={() => void navigator.clipboard.writeText(JSON.stringify(detail.rawPayload ?? {}, null, 2))}
                >
                  <Copy className="size-3" aria-hidden /> copiar
                </button>
              </div>
              <pre className="max-h-64 overflow-auto rounded-lg border border-line bg-hover/40 p-3 text-[11px] text-ink">
                {JSON.stringify(detail.rawPayload ?? {}, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end gap-2">
              {(detail.status === 'FAILED' || detail.needsReview) && (
                <Button variant="outline" loading={retry.isPending} onClick={() => retry.mutate(detail.caktoEventId)}>
                  <RotateCcw className="size-4" aria-hidden />
                  Reprocessar
                </Button>
              )}
              <Button
                variant="danger"
                loading={removeOne.isPending}
                onClick={() => {
                  if (window.confirm('Excluir este log?')) {
                    removeOne.mutate(detail.caktoEventId, { onSuccess: () => setDetailId(null) })
                  }
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                Excluir
              </Button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  )
}
