import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from './ChartCard.tsx'
import ChartTooltip from './ChartTooltip.tsx'
import { formatDayShort, formatPercent, formatSigned, weekdayLabel } from '../memberAnalysisData.ts'
import type { IMemberAnalyticsPoint, IMemberAnalyticsWeekday } from '../../../types/memberAnalytics.ts'

const tick = { fill: 'var(--color-muted)', fontSize: 12 }
const grid = { vertical: false, strokeDasharray: '3 3', stroke: 'var(--color-line)' }

function numberTick(value: number | string): string {
  return Number(value).toLocaleString('pt-BR')
}

function dayAxis() {
  return (
    <XAxis
      dataKey="day"
      tickFormatter={formatDayShort}
      tick={tick}
      axisLine={false}
      tickLine={false}
      minTickGap={24}
    />
  )
}

function numberAxis(allowDecimals = false) {
  return (
    <YAxis
      tickFormatter={numberTick}
      tick={tick}
      axisLine={false}
      tickLine={false}
      width={44}
      allowDecimals={allowDecimals}
    />
  )
}

export function ParticipantsChart({ series }: { series: IMemberAnalyticsPoint[] }) {
  return (
    <ChartCard title="Evolução de participantes" legend={[{ label: 'Participantes', color: 'var(--color-primary)' }]}>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="member-participants-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid {...grid} />
          {dayAxis()}
          <YAxis
            domain={['dataMin - 10', 'dataMax + 10']}
            tickFormatter={numberTick}
            tick={tick}
            axisLine={false}
            tickLine={false}
            width={44}
            allowDecimals={false}
          />
          <Tooltip
            content={<ChartTooltip labelFormatter={formatDayShort} />}
            cursor={{ stroke: 'var(--color-line)' }}
          />
          <Area
            type="monotone"
            dataKey="participants"
            name="Participantes"
            stroke="var(--color-primary)"
            strokeWidth={2}
            fill="url(#member-participants-fill)"
            connectNulls={false}
            dot={series.length === 1 ? { r: 4, fill: 'var(--color-primary)', stroke: 'var(--color-surface)' } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function JoinsLeavesChart({ series }: { series: IMemberAnalyticsPoint[] }) {
  return (
    <ChartCard
      title="Entradas e saídas"
      legend={[
        { label: 'Entradas', color: 'var(--color-primary)' },
        { label: 'Saídas', color: 'var(--color-muted)' },
      ]}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid {...grid} />
          {dayAxis()}
          {numberAxis()}
          <Tooltip
            content={<ChartTooltip labelFormatter={formatDayShort} />}
            cursor={{ fill: 'var(--color-hover)' }}
          />
          <Bar
            dataKey="joins"
            name="Entradas"
            fill="var(--color-primary)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
          <Bar
            dataKey="leaves"
            name="Saídas"
            fill="var(--color-muted)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function NetChart({ series }: { series: IMemberAnalyticsPoint[] }) {
  return (
    <ChartCard title="Saldo diário" legend={[{ label: 'Saldo', color: 'var(--color-primary)' }]}>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...grid} />
          {dayAxis()}
          {numberAxis()}
          <Tooltip
            content={<ChartTooltip labelFormatter={formatDayShort} valueFormatter={formatSigned} />}
            cursor={{ fill: 'var(--color-hover)' }}
          />
          <ReferenceLine y={0} stroke="var(--color-line-strong)" strokeDasharray="3 3" />
          <Bar dataKey="net" name="Saldo" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {series.map((point) => (
              <Cell
                key={point.day}
                fill={point.net >= 0 ? 'var(--color-primary)' : 'var(--color-muted)'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function ExitRateChart({ series }: { series: IMemberAnalyticsPoint[] }) {
  return (
    <ChartCard title="Taxa de saídas" legend={[{ label: 'Taxa de saídas', color: 'var(--color-primary)' }]}>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...grid} />
          {dayAxis()}
          <YAxis
            tickFormatter={(value) => formatPercent(Number(value))}
            tick={tick}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <Tooltip
            content={<ChartTooltip labelFormatter={formatDayShort} valueFormatter={formatPercent} />}
            cursor={{ stroke: 'var(--color-line)' }}
          />
          <Line
            type="monotone"
            dataKey="exitRate"
            name="Taxa de saídas"
            stroke="var(--color-primary)"
            strokeWidth={2}
            connectNulls={false}
            dot={series.length === 1 ? { r: 4, fill: 'var(--color-primary)', stroke: 'var(--color-surface)' } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function WeekdayChart({ weekdays }: { weekdays: IMemberAnalyticsWeekday[] }) {
  const data = weekdays.map((item) => ({
    label: weekdayLabel(item.weekday),
    joins: item.joins,
    leaves: item.leaves,
  }))

  return (
    <ChartCard
      title="Padrão por dia da semana"
      legend={[
        { label: 'Entradas', color: 'var(--color-primary)' },
        { label: 'Saídas', color: 'var(--color-muted)' },
      ]}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
          {numberAxis()}
          <Tooltip cursor={{ fill: 'var(--color-hover)' }} content={<ChartTooltip />} />
          <Bar
            dataKey="joins"
            name="Entradas"
            fill="var(--color-primary)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
          <Bar
            dataKey="leaves"
            name="Saídas"
            fill="var(--color-muted)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
