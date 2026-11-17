import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string
  caption: string
  percent: number | null
  to: string
}

export default function StatCard({ icon: Icon, label, value, caption, percent, to }: StatCardProps) {
  return (
    <Link
      to={to}
      className="flex h-full flex-col rounded-2xl bg-surface p-5 shadow-card transition-shadow hover:ring-1 hover:ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <span className="text-sm font-medium text-muted">{label}</span>
      </div>
      <p className="mt-4 text-2xl font-bold text-ink tabular-nums">{value}</p>
      <p className="text-xs text-muted">{caption}</p>
      <div className="mt-4">
        {percent !== null ? (
          <div className="flex items-center gap-3">
            <div
              className="h-1.5 min-w-0 flex-1 rounded-full bg-hover"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={label}
            >
              <div className="h-1.5 rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
            <span className="shrink-0 text-xs text-muted tabular-nums">{percent}%</span>
          </div>
        ) : (
          <p className="text-xs text-muted">Sem limite no plano</p>
        )}
      </div>
    </Link>
  )
}
