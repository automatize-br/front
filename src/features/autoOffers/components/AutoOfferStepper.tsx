import { Fragment } from 'react'
import { Check } from 'lucide-react'

// ============================================================================
// AutoOfferStepper — etapas do assistente (Ofertas → Programação → Destinos).
// Só etapas concluídas podem ser clicadas.
// ============================================================================

const STEPS = [
  { id: 1, label: 'Ofertas' },
  { id: 2, label: 'Programação' },
  { id: 3, label: 'Destinos' },
] as const

interface AutoOfferStepperProps {
  step: 1 | 2 | 3
  onStepClick: (step: 1 | 2 | 3) => void
}

export default function AutoOfferStepper({ step, onStepClick }: AutoOfferStepperProps) {
  return (
    <div className="flex items-center gap-3">
      {STEPS.map((item, index) => {
        const done = item.id < step
        const current = item.id === step
        const content = (
          <>
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                done || current ? 'bg-primary text-white' : 'border border-line-strong text-muted'
              }`}
            >
              {done ? <Check className="size-4" aria-hidden /> : item.id}
            </span>
            <span
              className={`text-sm ${current || done ? 'font-medium text-ink' : 'text-muted'} ${
                current ? '' : 'hidden sm:inline'
              }`}
            >
              {item.label}
            </span>
          </>
        )

        return (
          <Fragment key={item.id}>
            {index > 0 ? <span className="h-px flex-1 bg-line" aria-hidden /> : null}
            {done ? (
              <button type="button" onClick={() => onStepClick(item.id)} className="flex min-w-0 items-center gap-3">
                {content}
              </button>
            ) : (
              <div className="flex min-w-0 items-center gap-3" {...(current ? { 'aria-current': 'step' as const } : {})}>
                {content}
              </div>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
