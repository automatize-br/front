import { useDeferredValue, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileDown, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import Card from '../../../components/ui/Card.tsx'
import Button from '../../../components/ui/Button.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import type { IAdminSendHistoryItem } from '../../../services/adminApi.ts'
import { SOURCE_LABELS } from '../sendMonitorFormat.ts'
import { exportSendMonitorPdf } from '../sendMonitorPdf.ts'

function localDate(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export default function AdminSendMonitoringPage() {
  const [date, setDate] = useState(localDate)
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [onlyWithSends, setOnlyWithSends] = useState(false)
  const [page, setPage] = useState(1)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [exporting, setExporting] = useState(false)

  const list = useQuery({
    queryKey: ['admin', 'sends', date, deferredSearch, onlyWithSends, page],
    queryFn: () =>
      adminApi.getSendMonitor({
        date,
        ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
        ...(onlyWithSends ? { onlyWithSends: true } : {}),
        page,
        limit: 25,
      }),
  })

  const detail = useQuery({
    queryKey: ['admin', 'sends', date, selectedUserId],
    queryFn: () => adminApi.getSendMonitorDetail(selectedUserId as string, date),
    enabled: Boolean(selectedUserId),
  })

  const history = useQuery({
    queryKey: ['admin', 'sends', date, selectedUserId, 'history', historyPage],
    queryFn: () =>
      adminApi.getSendMonitorHistory(selectedUserId as string, {
        from: new Date(`${date}T00:00:00-03:00`).toISOString(),
        to: new Date(`${date}T23:59:59-03:00`).toISOString(),
        page: historyPage,
        limit: 50,
      }),
    enabled: Boolean(selectedUserId),
  })

  const items = useMemo(() => list.data?.items ?? [], [list.data])
  const totals = useMemo(
    () => items.reduce((acc, row) => ({ total: acc.total + row.total, sent: acc.sent + row.sent }), { total: 0, sent: 0 }),
    [items],
  )

  /**
   * Exporta o histórico do DIA em PDF — tudo no front, sem endpoint novo.
   * O histórico é paginado (50/página, teto de 2000 no servidor), então
   * buscamos todas as páginas antes de montar o documento.
   */
  async function handleExportPdf() {
    if (!selectedUserId || exporting) return
    setExporting(true)
    try {
      const from = new Date(`${date}T00:00:00-03:00`).toISOString()
      const to = new Date(`${date}T23:59:59-03:00`).toISOString()
      const all: IAdminSendHistoryItem[] = []
      let current = 1
      let totalPages = 1
      let apiTotal = 0
      do {
        const result = await adminApi.getSendMonitorHistory(selectedUserId, { from, to, page: current, limit: 50 })
        all.push(...result.items)
        totalPages = result.totalPages
        apiTotal = result.total
        current += 1
      } while (current <= totalPages && current <= 40)

      await exportSendMonitorPdf({
        day: date,
        user: detail.data?.user ?? null,
        counter: detail.data?.counter ?? null,
        items: all,
        query: { pages: Math.min(totalPages, 40), perPage: 50, total: apiTotal },
      })
      toast.success(`PDF gerado com ${all.length} execução(ões).`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          Dia
          <input
            type="date"
            value={date}
            max={localDate()}
            onChange={(event) => {
              setDate(event.target.value || localDate())
              setPage(1)
              setSelectedUserId(null)
            }}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
          Buscar usuário
          <input
            type="search"
            value={search}
            placeholder="nome ou e-mail"
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-muted">
          <input
            type="checkbox"
            checked={onlyWithSends}
            onChange={(event) => {
              setOnlyWithSends(event.target.checked)
              setPage(1)
            }}
          />
          Só com envios
        </label>
        <Button variant="outline" onClick={() => list.refetch()} loading={list.isFetching}>
          <RefreshCw className="mr-1 size-4" aria-hidden />
          Atualizar
        </Button>
        <div className="ml-auto flex gap-4 text-sm">
          <span className="text-muted">
            Envios reservados: <strong className="text-ink">{totals.total}</strong>
          </span>
          <span className="text-muted">
            Confirmados: <strong className="text-ink">{totals.sent}</strong>
          </span>
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3">Usuário</th>
              <th className="px-4 py-3">Nível</th>
              <th className="px-4 py-3 text-right">Reservados</th>
              <th className="px-4 py-3 text-right">Confirmados</th>
              <th className="px-4 py-3 text-right">Teto/dia</th>
              <th className="px-4 py-3">Por origem</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  {list.isLoading
                    ? 'Carregando…'
                    : list.isError
                      ? 'Falha ao carregar os envios. Tente novamente.'
                      : 'Nenhum envio registrado neste dia.'}
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.userId} className="border-b border-line/60 last:border-b-0">
                  <td className="px-4 py-2">
                    <div className="font-medium text-ink">{row.name}</div>
                    <div className="text-xs text-muted">{row.email}</div>
                  </td>
                  <td className="px-4 py-2 text-xs text-muted">{row.level ?? '—'}</td>
                  <td className="px-4 py-2 text-right font-semibold">{row.total}</td>
                  <td className="px-4 py-2 text-right">{row.sent}</td>
                  <td className="px-4 py-2 text-right">
                    {row.dailyUserTotal > 0 ? row.dailyUserTotal : <span className="text-muted">Sem teto</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(row.bySource)
                        .filter(([, count]) => count > 0)
                        .map(([source, count]) => (
                          <Badge key={source} variant="neutral">
                            {SOURCE_LABELS[source] ?? source}: {count}
                          </Badge>
                        ))}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSelectedUserId(row.userId)
                        setHistoryPage(1)
                      }}
                    >
                      Detalhes
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-muted">
          <span>
            {list.data ? `${list.data.total} usuário(s) · página ${list.data.page} de ${list.data.totalPages}` : ''}
          </span>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              disabled={!list.data || list.data.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Anterior
            </Button>
            <Button
              variant="ghost"
              disabled={!list.data || list.data.page >= list.data.totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>

      {selectedUserId && (
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">Detalhe do usuário</h2>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                onClick={handleExportPdf}
                loading={exporting}
                disabled={!detail.data?.user}
                title="Baixa um PDF com todo o histórico do dia deste usuário"
                data-testid="export-send-report"
              >
                <FileDown className="size-4" aria-hidden />
                Exportar PDF
              </Button>
              <Button variant="ghost" onClick={() => setSelectedUserId(null)}>
                Fechar
              </Button>
            </div>
          </div>

          {detail.isLoading ? (
            <p className="text-sm text-muted">Carregando…</p>
          ) : !detail.data?.counter ? (
            <p className="text-sm text-muted">Sem contadores neste dia.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-muted">Contadores</p>
                <p className="mt-1 text-sm text-ink">
                  Reservados: <strong>{detail.data.counter.total}</strong> · Confirmados:{' '}
                  <strong>{detail.data.counter.sent}</strong>
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {Object.entries(detail.data.counter.bySource)
                    .filter(([, count]) => count > 0)
                    .map(([source, count]) => (
                      <Badge key={source} variant="info">
                        {SOURCE_LABELS[source] ?? source}: {count}
                      </Badge>
                    ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-muted">Piso por grupo (último envio)</p>
                {detail.data.gates.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">Nenhum gate registrado.</p>
                ) : (
                  <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto text-sm">
                    {detail.data.gates.map((gate) => (
                      <li key={`${gate.whatsappAccountId}:${gate.groupId}`} className="flex justify-between gap-2 border-b border-line/60 py-1">
                        <span className="truncate text-ink">{gate.groupName ?? gate.groupId}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {gate.lastSentAt ? new Date(gate.lastSentAt).toLocaleString('pt-BR') : '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase text-muted">Histórico do dia</p>
            {history.isLoading ? (
              <p className="mt-1 text-sm text-muted">Carregando…</p>
            ) : (history.data?.items.length ?? 0) === 0 ? (
              <p className="mt-1 text-sm text-muted">Nenhuma execução neste dia.</p>
            ) : (
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead>
                    <tr className="border-b border-line text-left uppercase tracking-wide text-muted">
                      <th className="py-1 pr-3">Agendado</th>
                      <th className="py-1 pr-3">Enviado</th>
                      <th className="py-1 pr-3">Origem</th>
                      <th className="py-1 pr-3">Status</th>
                      <th className="py-1 pr-3">Atraso</th>
                      <th className="py-1 pr-3">Grupo</th>
                      <th className="py-1 pr-3">Produto</th>
                      <th className="py-1">Erro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.data?.items.map((item) => (
                      <tr key={item.id} className="border-b border-line/60 last:border-b-0">
                        <td className="py-1 pr-3">
                          {item.scheduledAt ? new Date(item.scheduledAt).toLocaleTimeString('pt-BR') : '—'}
                        </td>
                        <td className="py-1 pr-3">
                          {item.sentAt ? new Date(item.sentAt).toLocaleTimeString('pt-BR') : '—'}
                        </td>
                        <td className="py-1 pr-3">{SOURCE_LABELS[item.source] ?? item.source}</td>
                        <td className="py-1 pr-3">{item.status}</td>
                        <td className="py-1 pr-3">
                          {item.lateMinutes !== null ? (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                item.lateMinutes >= 10 ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'
                              }`}
                              title={`Agendado para ${item.scheduledAt ? new Date(item.scheduledAt).toLocaleString('pt-BR') : '—'} e ainda não enviado`}
                            >
                              +{item.lateMinutes} min
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="py-1 pr-3">
                          <span className="text-ink">{item.groupName ?? item.groupId}</span>
                          <span className="block text-[10px] text-muted">{item.groupId}</span>
                        </td>
                        <td className="py-1 pr-3">
                          {item.offerUrl ? (
                            <a href={item.offerUrl} target="_blank" rel="noreferrer" className="text-plum hover:underline">
                              {item.productTitle ?? 'Abrir oferta'}
                            </a>
                          ) : (
                            (item.productTitle ?? '—')
                          )}
                        </td>
                        <td className="py-1 text-red-600">{item.errorCode ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {history.data
                      ? `${history.data.total} execução(ões) · página ${history.data.page} de ${history.data.totalPages}`
                      : ''}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      disabled={!history.data || history.data.page <= 1}
                      onClick={() => setHistoryPage((current) => Math.max(1, current - 1))}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={!history.data || history.data.page >= history.data.totalPages}
                      onClick={() => setHistoryPage((current) => current + 1)}
                    >
                      Próxima
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
