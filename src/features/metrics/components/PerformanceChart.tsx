import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartTooltip from './ChartTooltip.tsx'
import { formatCurrencyCents, formatDayShort } from '../metricsData.ts'
import type { IMetricsPerformancePoint } from '../../../types/metrics.ts'

export type PerformanceMetric = 'clicks' | 'orders' | 'commission'

const tick = { fill: 'var(--color-muted)', fontSize: 12 }
const grid = { vertical: false, strokeDasharray: '3 3', stroke: 'var(--color-line)' }

const METRIC_CONFIG: Record<
  PerformanceMetric,
  { name: string; dataKey: keyof IMetricsPerformancePoint; valueFormatter?: (value: number) => string }
> = {
  clicks: { name: 'Cliques', dataKey: 'clicks' },
  orders: { name: 'Pedidos', dataKey: 'orders' },
  commission: {
    name: 'Comissão',
    dataKey: 'commissionCents',
    valueFormatter: formatCurrencyCents,
  },
}

function formatNumberTick(value: number | string): string {
  return Number(value).toLocaleString('pt-BR')
}

function formatCurrencyTick(value: number | string): string {
  return `R$ ${(Number(value) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

export default function PerformanceChart({
  series,
  metric,
}: {
  series: IMetricsPerformancePoint[]
  metric: PerformanceMetric
}) {
  const config = METRIC_CONFIG[metric]

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="metrics-performance-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...grid} />
        <XAxis
          dataKey="day"
          tickFormatter={formatDayShort}
          tick={tick}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          tickFormatter={metric === 'commission' ? formatCurrencyTick : formatNumberTick}
          tick={tick}
          axisLine={false}
          tickLine={false}
          width={metric === 'commission' ? 68 : 44}
          allowDecimals={false}
        />
        <Tooltip
          content={<ChartTooltip labelFormatter={formatDayShort} valueFormatter={config.valueFormatter} />}
          cursor={{ stroke: 'var(--color-line)' }}
        />
        <Area
          type="monotone"
          dataKey={config.dataKey}
          name={config.name}
          stroke="var(--color-primary)"
          strokeWidth={2}
          fill="url(#metrics-performance-fill)"
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
