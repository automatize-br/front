import type { ReactNode } from 'react'
import Card from '../../../components/ui/Card.tsx'

interface ChartCardProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export default function ChartCard({ title, subtitle, actions, className = '', children }: ChartCardProps) {
  return (
    <Card className={`flex h-full flex-col p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  )
}
