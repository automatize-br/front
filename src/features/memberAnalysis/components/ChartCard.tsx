import type { ReactNode } from 'react'
import Card from '../../../components/ui/Card.tsx'

interface ChartLegendItem {
  label: string
  color: string
}

interface ChartCardProps {
  title: string
  legend: ChartLegendItem[]
  children: ReactNode
}

export default function ChartCard({ title, legend, children }: ChartCardProps) {
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <div className="flex flex-wrap items-center gap-3">
          {legend.map((item) => (
            <span key={item.label} className="flex items-center gap-1.5 text-xs text-muted">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  )
}
