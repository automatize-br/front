import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'

interface KpiCardProps {
  icon: LucideIcon
  label: string
  value: string
  delta: number | null
  deltaLabel: string | null
}

export default function KpiCard({ icon: Icon, label, value, delta, deltaLabel }: KpiCardProps) {
  const tone = delta === null || delta === 0 ? 'text-muted' : delta > 0 ? 'text-success' : 'text-danger'

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{label}</p>
        <Icon className="size-4 shrink-0 text-primary" aria-hidden />
      </div>
      <p className="mt-2 text-2xl font-bold text-ink tabular-nums">{value}</p>
      {delta === null || deltaLabel === null ? (
        <p className="mt-1 text-xs text-muted">Sem comparação</p>
      ) : (
        <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
          {delta > 0 ? (
            <ArrowUpRight className="size-3.5 text-success" aria-hidden />
          ) : delta < 0 ? (
            <ArrowDownRight className="size-3.5 text-danger" aria-hidden />
          ) : null}
          <span className={`font-medium ${tone}`}>{deltaLabel}</span>
          <span>vs. período anterior</span>
        </p>
      )}
    </Card>
  )
}
