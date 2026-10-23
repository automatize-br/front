interface PlanLimitInlineProps {
  className?: string
  label: string
  used: number
  limit: number
  /** Unidade exibida (ex.: "grupos", "envios"). */
  unit?: string
}

/** Linha compacta de limite+uso para formulários (sem hardcode de número). */
export default function PlanLimitInline({ className, label, used, limit, unit = '' }: PlanLimitInlineProps) {
  const unlimited = limit <= 0
  const over = !unlimited && used > limit
  return (
    <p className={`text-xs ${over ? 'font-semibold text-red-600' : 'text-muted'} ${className ?? ''}`} aria-live="polite">
      {label}: {used}
      {unlimited ? ' (sem teto)' : ` de ${limit}`} {unit}
      {over ? ' — acima do limite do plano' : ''}
    </p>
  )
}
