import type { ReactNode } from 'react'
import Panel from './Panel.tsx'

interface StepCardProps {
  number: string
  icon: ReactNode
  title: string
  description: ReactNode
  cta: ReactNode
  helper: ReactNode
}

export default function StepCard({ number, icon, title, description, cta, helper }: StepCardProps) {
  return (
    <Panel className="flex flex-col gap-4 p-5 sm:p-6 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
      <div className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">
          {number}
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-canvas/60 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug text-ink">{title}</h3>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        </div>
      </div>
      {cta}
      <p className="text-xs text-muted">{helper}</p>
    </Panel>
  )
}
