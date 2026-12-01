import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Ban, Clock, Inbox, Package, Send } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { groupApi } from '../../../services/whatsappApi.ts'
import { formatBRL } from '../../../utils/format.ts'
import { safeImageUrl } from '../../../utils/urlSafety.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import { describeCaptureOutcome, formatCaptureMoment } from '../helpers/captureOutcome.ts'
import type { IMonitorCaptureView, MonitorCapturePeriod } from '../../../types/monitorCapture.ts'
import type { IGroupView } from '../../../types/whatsapp.ts'

const PAGE_SIZE = 20

const BUCKET_OPTIONS = [
  { value: 'all', label: 'Todos os resultados' },
  { value: 'sent', label: 'Enviadas' },
  { value: 'waiting', label: 'Aguardando envio' },
  { value: 'refused', label: 'Recusadas' },
]

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Hoje' },
  { value: 'yesterday', label: 'Ontem' },
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
]

interface CapturedOffersPanelProps {
  groups: IGroupView[]
  groupId: string
  onGroupChange: (groupId: string) => void
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  caption,
}: {
  icon: LucideIcon
  label: string
  value: number
  caption: string
}) {
  return (
    <Card className="flex items-start gap-3 p-4 sm:p-5">
      <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="text-2xl font-bold text-ink tabular-nums">{value.toLocaleString('pt-BR')}</p>
        <p className="text-xs text-muted">{caption}</p>
      </div>
    </Card>
  )
}

function captureTitle(view: IMonitorCaptureView): string {
  if (view.title) return view.title
  if (view.outcome === 'queued') return 'Processando oferta…'
  if (view.outcome === 'refused' || view.outcome === 'failed' || view.outcome === 'expired') {
    return 'Oferta não aproveitada'
  }
  return 'Oferta capturada'
}

function CaptureRow({ view }: { view: IMonitorCaptureView }) {
  const image = safeImageUrl(view.image)
  const outcome = describeCaptureOutcome(view)
  const badgeVariant = outcome.tone === 'muted' ? 'neutral' : outcome.tone
  const title = captureTitle(view)
  const hasPrice = view.price !== null
  const hasOriginalPrice = view.price !== null && view.originalPrice !== null && view.originalPrice > view.price

  return (
    <li className="grid grid-cols-[56px_minmax(0,1fr)] gap-3 p-4 md:grid-cols-[56px_minmax(0,1fr)_160px_190px] md:items-start">
      {image ? (
        <img src={image} alt="" className="size-14 shrink-0 rounded-lg bg-hover object-cover" />
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-hover">
          <Package className="size-5 text-muted" aria-hidden />
        </span>
      )}

      <div className="min-w-0 md:col-start-2">
        <p className="line-clamp-2 break-words font-semibold text-ink">{title}</p>
        {view.marketplace || hasPrice ? (
          <p className="mt-0.5 text-xs text-muted">
            {view.marketplace ? MARKETPLACE_LABELS[view.marketplace] : null}
            {view.marketplace && hasPrice ? ' · ' : null}
            {hasPrice ? formatBRL(view.price) : null}
            {hasOriginalPrice ? <s className="ml-1">{formatBRL(view.originalPrice)}</s> : null}
          </p>
        ) : null}
        {!view.title && view.textExcerpt ? (
          <p className="mt-1 truncate rounded-md bg-hover px-2 py-1 text-xs text-muted">
            "{view.textExcerpt}"
          </p>
        ) : null}
      </div>

      <div className="col-start-2 min-w-0 md:col-start-3 md:row-start-1">
        <p className="text-xs text-muted">
          De <b className="font-semibold text-ink">{view.groupName ?? 'grupo monitorado'}</b>
        </p>
        <p className="mt-0.5 text-xs text-muted">{formatCaptureMoment(view.createdAt)}</p>
      </div>

      <div className="col-start-2 min-w-0 md:col-start-4 md:row-start-1">
        <Badge variant={badgeVariant}>{outcome.label}</Badge>
        <p className="mt-1 break-words text-xs text-muted">{outcome.detail}</p>
      </div>
    </li>
  )
}

export default function CapturedOffersPanel({ groups, groupId, onGroupChange }: CapturedOffersPanelProps) {
  const [bucket, setBucket] = useState<'all' | 'sent' | 'waiting' | 'refused'>('all')
  const [period, setPeriod] = useState<MonitorCapturePeriod>('7')

  const { data, isLoading, isError, refetch, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['monitor-captures', groupId, bucket, period],
    queryFn: ({ pageParam }) =>
      groupApi.listCaptures({
        ...(groupId ? { groupId } : {}),
        ...(bucket === 'all' ? {} : { bucket }),
        ...(period === 'today' || period === 'yesterday'
          ? { period }
          : { days: period === '30' ? 30 : 7 }),
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.limit < lastPage.total ? lastPage.page + 1 : undefined,
  })

  const items = data?.pages.flatMap((page) => page.items) ?? []
  const summary = data?.pages[0]?.summary
  const total = data?.pages[0]?.total ?? 0

  const filters = (
    <div className="grid gap-3 sm:grid-cols-3">
      <Select
        aria-label="Grupo"
        value={groupId || 'all'}
        onChange={(value) => onGroupChange(value === 'all' ? '' : value)}
        options={[
          { value: 'all', label: 'Todos os monitorados' },
          ...groups.map((group) => ({ value: group.groupId, label: group.name })),
        ]}
      />
      <Select
        aria-label="Resultado"
        value={bucket}
        onChange={(value) => setBucket(value as typeof bucket)}
        options={BUCKET_OPTIONS}
      />
      <Select
        aria-label="Período"
        value={period}
        onChange={(value) => setPeriod(value as MonitorCapturePeriod)}
        options={PERIOD_OPTIONS}
      />
    </div>
  )

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <SummaryCard icon={Inbox} label="Capturadas" value={summary.captured} caption="mensagens com link" />
          <SummaryCard icon={Send} label="Enviadas" value={summary.sent} caption="pela automação de destino" />
          <SummaryCard
            icon={Clock}
            label="Aguardando envio"
            value={summary.waiting}
            caption="na fila da automação"
          />
          <SummaryCard icon={Ban} label="Recusadas" value={summary.refused} caption="por filtro ou erro" />
        </div>
      ) : null}

      {filters}

      {isLoading ? (
        <Card className="space-y-3 p-6">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </Card>
      ) : isError ? (
        <Card className="p-6">
          <p className="text-sm text-danger">Não foi possível carregar as capturas.</p>
          <Button variant="outline" className="mt-3 h-11" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Nenhuma oferta capturada no período"
          description="Quando alguém postar um link de produto nos grupos monitorados, ele aparece aqui."
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {items.map((view) => (
              <CaptureRow key={view.captureId} view={view} />
            ))}
          </ul>
          {items.length < total ? (
            <div className="border-t border-line p-4 text-center">
              <Button
                variant="outline"
                className="h-11 w-full sm:w-auto"
                loading={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                Carregar mais
              </Button>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  )
}
