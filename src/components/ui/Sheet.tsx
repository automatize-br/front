import { useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { useModalLayer } from './useModalLayer.ts'

type SheetSide = 'right' | 'left'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  side?: SheetSide
  className?: string
  children: ReactNode
}

// ============================================================================
// Sheet — painel lateral (drawer) no padrão Vupia, sem dependências.
// ESC/overlay fecham; foco preso; scroll do body travado (ver useModalLayer).
// ============================================================================

export default function Sheet({
  open,
  onClose,
  title,
  description,
  side = 'right',
  className = '',
  children,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useModalLayer(panelRef, open, onClose)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-ink/40" onClick={onClose} role="presentation">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        {...(title ? { 'aria-labelledby': titleId } : { 'aria-label': 'Painel' })}
        {...(description ? { 'aria-describedby': descriptionId } : {})}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className={`absolute inset-y-0 flex w-full max-w-md flex-col overflow-y-auto bg-surface p-6 shadow-pop outline-none ${
          side === 'right' ? 'right-0' : 'left-0'
        } ${className}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && (
              <h2 id={titleId} className="text-lg font-bold text-ink">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="mt-0.5 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label="Fechar"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
