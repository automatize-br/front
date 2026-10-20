import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

// ============================================================================
// DateTimeField — input `datetime-local` (ou `date`, via prop `type`) que ABRE
// o seletor no clique (`showPicker`) e respeita o tema escuro (`color-scheme`).
// Sem isso, em tema escuro o ícone nativo fica invisível e clicar no campo só
// focava (não abria).
// ============================================================================

interface DateTimeFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  label?: string
  hint?: string
  type?: 'datetime-local' | 'date'
}

export default function DateTimeField({ label, hint, id, type = 'datetime-local', ...props }: DateTimeFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div>
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <input
        {...props}
        id={inputId}
        type={type}
        className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink [color-scheme:light] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:[color-scheme:dark]"
        onClick={(event) => {
          props.onClick?.(event)
          const input = event.currentTarget
          if (typeof input.showPicker === 'function') {
            try {
              input.showPicker()
            } catch {
              /* showPicker pode lançar se não permitido — o clique nativo ainda funciona */
            }
          }
        }}
      />
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
