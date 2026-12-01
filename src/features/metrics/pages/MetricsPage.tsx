import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  BarChart3,
  CircleDollarSign,
  Info,
  MousePointerClick,
  Percent,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import type { SelectOption } from '../../../components/ui/Select.tsx'
import { metricsApi } from '../../../services/metricsApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import {
  deltaPercent,
  deltaPoints,
  formatCurrencyCents,
  formatDelta,
  formatTime,
} from '../metricsData.ts'
import KpiCard from '../components/KpiCard.tsx'
import ChartCard from '../components/ChartCard.tsx'
import PerformanceChart from '../components/PerformanceChart.tsx'
import type { PerformanceMetric } from '../components/PerformanceChart.tsx'
import TopProductsCard from '../components/TopProductsCard.tsx'
import type { MetricsMarketplace, MetricsPeriod } from '../../../types/metrics.ts'

const PERIOD_OPTIONS: SelectOption[] = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
]

const MARKETPLACE_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Todas as lojas' },
  { value: 'shopee', label: 'Shopee' },
]

const CHART_TABS: Array<{ value: PerformanceMetric; label: string; subtitle: string }> = [
  { value: 'clicks', label: 'Cliques', subtitle: 'Cliques por dia' },
  { value: 'orders', label: 'Pedidos', subtitle: 'Pedidos por dia' },
  { value: 'commission', label: 'Comissão', subtitle: 'Comissão por dia' },
]

function conversionValue(value: number | null): string {
  if (value === null) return '—'
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}

export default function MetricsPage() {
  const queryClient = useQueryClient()
  const [period, setPeriod] = useState<MetricsPeriod>('7d')
  const [marketplace, setMarketplace] = useState<MetricsMarketplace>('all')
  const [chartMetric, setChartMetric] = useState<PerformanceMetric>('clicks')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['metrics-performance', period, marketplace],
    queryFn: () => metricsApi.getPerformance({ period, marketplace }),
  })

  const sync = useMutation({
    mutationFn: () => metricsApi.syncPerformance(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['metrics-performance'] })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const activeTab = CHART_TABS.find((tab) => tab.value === chartMetric) ?? CHART_TABS[0]
  const commissionDelta = data
    ? deltaPercent(data.kpis.commissionCents.value, data.kpis.commissionCents.previous)
    : null
  const ordersDelta = data ? deltaPercent(data.kpis.orders.value, data.kpis.orders.previous) : null
  const clicksDelta = data ? deltaPercent(data.kpis.clicks.value, data.kpis.clicks.previous) : null
  const conversion = data?.kpis.conversionRate
  const conversionDelta =
    conversion && conversion.value !== null && conversion.previous !== null
      ? Math.round((conversion.value - conversion.previous) * 10) / 10
      : null
  const conversionDeltaLabel = conversion
    ? deltaPoints(conversion.value, conversion.previous)
    : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Métricas</h1>
          <p className="mt-1 text-sm text-muted">Acompanhe os resultados das suas ofertas.</p>
        </div>
        <div className="flex items-center gap-3 sm:shrink-0">
          <span className="text-xs text-muted">
            {data?.lastSyncAt ? `Atualizado às ${formatTime(data.lastSyncAt)}` : 'Ainda não sincronizado'}
          </span>
          <button
            type="button"
            onClick={() => sync.mutate()}
            disabled={!data?.shopeeConnected || sync.isPending}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-info disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${sync.isPending ? 'animate-spin' : ''}`} aria-hidden />
            Atualizar
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <Select
          aria-label="Período"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={(value) => setPeriod(value as MetricsPeriod)}
        />
        <Select
          aria-label="Loja"
          options={MARKETPLACE_OPTIONS}
          value={marketplace}
          onChange={(value) => setMarketplace(value as MetricsMarketplace)}
        />
      </div>

      {isLoading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-[372px] rounded-2xl lg:col-span-2" />
            <Skeleton className="h-[372px] rounded-2xl" />
          </div>
        </>
      ) : isError || !data ? (
        <EmptyState
          icon={BarChart3}
          title="Não foi possível carregar as métricas"
          description="Houve um erro ao buscar os dados. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <>
          {!data.shopeeConnected ? (
            <Card className="flex flex-col gap-3 border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Conecte a API da Shopee para ver pedidos e comissões
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Os cliques dos seus links já aparecem. Pedidos e comissão dependem da Senha da API Shopee.
                  </p>
                </div>
              </div>
              <Link to="/settings/platforms" className="shrink-0">
                <Button className="w-full sm:w-auto">Conectar Shopee</Button>
              </Link>
            </Card>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={CircleDollarSign}
              label="Comissão (estimada)"
              value={formatCurrencyCents(data.kpis.commissionCents.value)}
              delta={commissionDelta}
              deltaLabel={commissionDelta !== null ? formatDelta(commissionDelta) : null}
            />
            <KpiCard
              icon={ShoppingBag}
              label="Pedidos"
              value={data.kpis.orders.value.toLocaleString('pt-BR')}
              delta={ordersDelta}
              deltaLabel={ordersDelta !== null ? formatDelta(ordersDelta) : null}
            />
            <KpiCard
              icon={MousePointerClick}
              label="Cliques"
              value={data.kpis.clicks.value.toLocaleString('pt-BR')}
              delta={clicksDelta}
              deltaLabel={clicksDelta !== null ? formatDelta(clicksDelta) : null}
            />
            <KpiCard
              icon={Percent}
              label="Conversão"
              value={conversionValue(conversion?.value ?? null)}
              delta={conversionDelta}
              deltaLabel={conversionDeltaLabel}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard
              title="Evolução no período"
              subtitle={activeTab.subtitle}
              className="lg:col-span-2"
              actions={
                <div className="inline-flex items-center gap-1 rounded-full bg-hover p-0.5">
                  {CHART_TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      aria-pressed={chartMetric === tab.value}
                      onClick={() => setChartMetric(tab.value)}
                      className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[""] ${
                        chartMetric === tab.value
                          ? 'bg-primary text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              }
            >
              <PerformanceChart series={data.series} metric={chartMetric} />
            </ChartCard>
            <TopProductsCard products={data.topProducts} />
          </div>

          <p className="text-xs text-muted">
            Cliques contam os links curtos da Vupia. Pedidos e comissão vêm da API da Shopee e podem levar
            algumas horas para aparecer.
          </p>
        </>
      )}
    </div>
  )
}
