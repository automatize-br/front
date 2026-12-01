import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, Clock, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import Button from '../../../components/ui/Button.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { formatBRL, formatPercent } from '../../../utils/format.ts'

// ============================================================================
// Admin → Monitor de preços.
// FIFO por padrão (mais antigas primeiro), ordenável por qualquer coluna e com
// busca livre (oferta, plataforma e usuário/e-mail). Cada linha mostra a
// mensagem "Plataforma: Tipo, Usuario: email" + flag do tipo para validação.
// ============================================================================

const STATUS_FILTER = [
  { value: '', label: 'Todas' },
  { value: 'OPEN', label: 'Abertas' },
  { value: 'RESOLVED', label: 'Resolvidas' },
]

type SortKey = 'message' | 'title' | 'originalPrice' | 'ratio' | 'detectedAt' | 'kind' | 'status'

const SORT_MAP: Record<SortKey, string> = {
  message: 'kind',
  title: 'title',
  originalPrice: 'originalPrice',
  ratio: 'ratio',
  detectedAt: 'detectedAt',
  kind: 'kind',
  status: 'status',
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
  } catch {
    return iso
  }
}

function ageLabel(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'agora'
  const minutes = Math.round(diffMs / 60_000)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  return `${Math.round(hours / 24)} d`
}

function SortHeader({
  label,
  column,
  sort,
  dir,
  onToggle,
  className = '',
}: {
  label: string
  column: SortKey
  sort: SortKey
  dir: 'asc' | 'desc'
  onToggle: (column: SortKey) => void
  className?: string
}) {
  const active = sort === column
  const Icon = active ? (dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <th className={`px-4 py-3 ${className}`}>
      <button
        type="button"
        onClick={() => onToggle(column)}
        className={`inline-flex items-center gap-1 uppercase tracking-wide transition-colors ${
          active ? 'text-primary' : 'text-muted hover:text-ink'
        }`}
        title={`Ordenar por ${label.toLowerCase()}`}
      >
        {label}
        <Icon className="size-3.5" aria-hidden />
      </button>
    </th>
  )
}

export default function AdminPriceMonitorPage() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const [sort, setSort] = useState<SortKey>('detectedAt')
  const [dir, setDir] = useState<'asc' | 'desc'>('asc')
  const queryClient = useQueryClient()

  const overview = useQuery({
    queryKey: ['admin', 'price-monitor', status, deferredSearch, sort, dir],
    queryFn: () =>
      adminApi.getPriceMonitor({
        ...(status ? { status } : {}),
        ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
        sort: SORT_MAP[sort],
        dir,
        limit: 200,
      }),
    refetchInterval: 60_000,
  })

  function toggleSort(key: SortKey): void {
    if (sort === key) {
      setDir((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSort(key)
    setDir(key === 'detectedAt' ? 'asc' : 'desc')
  }

  const resolve = useMutation({
    mutationFn: ({ anomalyId, resolved }: { anomalyId: string; resolved: boolean }) =>
      adminApi.resolvePriceAnomaly(anomalyId, resolved),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'price-monitor'] })
    },
  })

  const data = overview.data
  const items = data?.items ?? []
  const statusInfo = data?.status
  const runs = data?.runs ?? []
  const lastRun = runs.length > 0 ? runs[runs.length - 1] : null

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <ShieldAlert className="size-5 text-primary" aria-hidden />
            Monitor de preços
          </h2>
          <p className="mt-1 text-sm text-muted">
            Ofertas novas com preço implausível (ex.: parcela virando preço). Só leitura — não altera nem envia nada.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-72">
            <InputField
              label=""
              type="search"
              placeholder="Buscar por usuário, oferta ou plataforma"
              icon={<Search className="size-4" aria-hidden />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Buscar anomalias"
            />
          </div>
          <select
            aria-label="Filtrar por status"
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {STATUS_FILTER.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Button variant="ghost" onClick={() => void overview.refetch()} disabled={overview.isFetching}>
            <RefreshCw className={`size-4 ${overview.isFetching ? 'animate-spin' : ''}`} aria-hidden />
            Atualizar
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Clock className="size-4" aria-hidden />
            Última verificação
          </div>
          <p className="mt-2 text-lg font-semibold text-ink">{formatDateTime(statusInfo?.lastRunAt ?? null)}</p>
          <p className="mt-1 text-xs text-muted">
            {statusInfo
              ? `a cada ${statusInfo.intervalMinutes} min · ${statusInfo.enabled ? 'ativo' : 'pausado'}`
              : 'aguardando primeira execução'}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <AlertTriangle className="size-4" aria-hidden />
            Abertas
          </div>
          <p className={`mt-2 text-lg font-semibold ${(data?.summary.open ?? 0) > 0 ? 'text-danger' : 'text-ink'}`}>
            {data?.summary.open ?? 0}
          </p>
          <p className="mt-1 text-xs text-muted">{data?.summary.resolved ?? 0} resolvida(s)</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <AlertTriangle className="size-4" aria-hidden />
            Últimas 24h
          </div>
          <p className="mt-2 text-lg font-semibold text-ink">{data?.summary.last24h ?? 0}</p>
          <p className="mt-1 text-xs text-muted">{data?.summary.last7d ?? 0} nos últimos 7 dias</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <CheckCircle2 className="size-4" aria-hidden />
            Execuções OK (24h)
          </div>
          <p className="mt-2 text-lg font-semibold text-success">
            {data?.summary.runsOk24h ?? 0}
            <span className="text-sm font-normal text-muted"> / {data?.summary.runs24h ?? 0}</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {lastRun
              ? `última: ${lastRun.productsChecked + lastRun.messagesChecked} itens · ${lastRun.anomalyCount} anomalia(s)`
              : 'sem histórico ainda'}
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        {overview.isLoading ? (
          <p className="p-6 text-sm text-muted">Carregando…</p>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="mx-auto size-8 text-success" aria-hidden />
            <p className="mt-3 text-sm font-medium text-ink">Nenhuma anomalia de preço</p>
            <p className="mt-1 text-xs text-muted">
              O vigia não encontrou ofertas com preço abaixo de 15% do original
              {status ? ' no filtro selecionado' : ''}.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <SortHeader label="Mensagem" column="message" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="Oferta" column="title" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="De → Por" column="originalPrice" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="% do original" column="ratio" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="Detectada" column="detectedAt" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="Flags" column="kind" sort={sort} dir={dir} onToggle={toggleSort} />
                  <SortHeader label="Status" column="status" sort={sort} dir={dir} onToggle={toggleSort} />
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.anomalyId} className="border-t border-line align-top">
                    <td className="max-w-[20rem] px-4 py-3 font-mono text-xs text-muted">{item.message}</td>
                    <td className="max-w-[24rem] px-4 py-3">
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="mt-1 text-xs text-muted">
                        {item.occurrences > 1 ? `${item.occurrences} ocorrências` : '1 ocorrência'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-muted line-through">{formatBRL(item.originalPrice)}</span>
                      <span className="mx-1 text-muted">→</span>
                      <span className="font-semibold text-danger">{formatBRL(item.currentPrice)}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-danger">{formatPercent(item.ratio * 100)}</td>
                    <td className="px-4 py-3 text-muted">
                      {formatDateTime(item.detectedAt)}
                      <span className="ml-1 text-xs">({ageLabel(item.detectedAt)})</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.kind === 'product' ? 'neutral' : 'warning'}>{item.kindLabel}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {item.status === 'RESOLVED' ? (
                        <Badge variant="success">Resolvida</Badge>
                      ) : (
                        <Badge variant="danger">Aberta</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        onClick={() => resolve.mutate({ anomalyId: item.anomalyId, resolved: item.status !== 'RESOLVED' })}
                        disabled={resolve.isPending}
                      >
                        {item.status === 'RESOLVED' ? 'Reabrir' : 'Marcar resolvida'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-xs text-muted">
        FIFO: as mais antigas primeiro. Anomalia = preço atual abaixo de 15% do original. O vigia roda a cada{' '}
        {statusInfo?.intervalMinutes ?? 15} min, grava as execuções (inclusive as OK) para gráficos e apenas registra —
        nada é enviado.
      </p>
    </div>
  )
}
