import type { LucideIcon } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'

interface KpiCardProps {
  icon: LucideIcon
  label: string
  value: string
  caption: string
  valueClassName?: string
}

export default function KpiCard({ icon: Icon, label, value, caption, valueClassName = 'text-ink' }: KpiCardProps) {
  return (
    <Card className="flex items-start gap-3 p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className={`text-2xl font-bold tabular-nums ${valueClassName}`}>{value}</p>
        <p className="text-xs text-muted">{caption}</p>
      </div>
    </Card>
  )
}
