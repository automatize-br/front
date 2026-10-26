interface UsageMeterProps {
  label: string
  used: number
  limit: number
  /** Texto quando não há teto (limit = 0). */
  unlimitedLabel?: string
  className?: string
}

/** Barra de uso de um limite. `limit = 0` = sem teto (não há 80%). */
export default function UsageMeter({ label, used, limit, unlimitedLabel = 'Sem teto', className }: UsageMeterProps) {
  const unlimited = limit <= 0
  const percent = unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100))
  const tone = percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'

  return (
    <div className={`space-y-1 ${className ?? ''}`}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-muted">{unlimited ? unlimitedLabel : `${used} de ${limit}`}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-line/60"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit || 100}
        aria-valuenow={used}
      >
        <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: unlimited ? '0%' : `${percent}%` }} />
      </div>
    </div>
  )
}
