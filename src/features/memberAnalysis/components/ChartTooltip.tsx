interface TooltipPayloadItem {
  dataKey?: string | number
  name?: string | number
  value?: number | string | null
  color?: string
  payload?: Record<string, unknown>
}

interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string | number
  valueFormatter?: (value: number) => string
  labelFormatter?: (label: string) => string
}

export default function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
  labelFormatter,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  const rawLabel = String(label ?? '')

  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-card">
      <p className="mb-1 text-xs font-medium text-ink">
        {labelFormatter ? labelFormatter(rawLabel) : rawLabel}
      </p>
      <div className="space-y-0.5">
        {payload.map((item, index) => {
          const value = typeof item.value === 'number' ? item.value : Number(item.value ?? 0)
          return (
            <p
              key={`${String(item.dataKey ?? item.name ?? index)}`}
              className="flex items-center gap-2 text-xs text-ink"
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color ?? 'var(--color-primary)' }}
              />
              <span className="text-muted">{item.name}</span>
              <span className="ml-auto font-semibold tabular-nums">
                {valueFormatter ? valueFormatter(value) : value.toLocaleString('pt-BR')}
              </span>
            </p>
          )
        })}
      </div>
    </div>
  )
}
