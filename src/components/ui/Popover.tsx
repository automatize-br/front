import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

interface PopoverTriggerProps {
  onClick: () => void
  'aria-expanded': boolean
  'aria-haspopup': 'dialog'
  'aria-controls': string
}

interface PopoverProps {
  trigger: (props: PopoverTriggerProps) => ReactNode
  children: ReactNode
  align?: 'start' | 'end'
  className?: string
}

// ============================================================================
// Popover — painel flutuante ancorado (padrão Vupia, sem dependências).
// Fecha com ESC ou clique fora e restaura o foco ao gatilho. O gatilho recebe
// aria-expanded/aria-haspopup/aria-controls.
// ============================================================================

export default function Popover({ trigger, children, align = 'start', className = '' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    previouslyFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
      previouslyFocused.current?.focus()
    }
  }, [open])

  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({
        onClick: () => setOpen((current) => !current),
        'aria-expanded': open,
        'aria-haspopup': 'dialog',
        'aria-controls': panelId,
      })}
      {open && (
        <div
          id={panelId}
          role="dialog"
          className={`absolute top-full z-50 mt-2 min-w-48 rounded-lg border border-line bg-surface p-3 shadow-pop ${
            align === 'end' ? 'right-0' : 'left-0'
          } ${className}`}
        >
          {children}
        </div>
      )}
    </div>
  )
}
