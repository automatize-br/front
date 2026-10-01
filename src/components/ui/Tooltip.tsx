import type { ReactNode } from 'react'

// ============================================================================
// Tooltip — dica ao passar o mouse/focar (CSS puro, padrão Vupia, sem deps).
// ============================================================================

interface TooltipProps {
  label: string
  children: ReactNode
  side?: 'top' | 'bottom'
  className?: string
}

export default function Tooltip({ label, children, side = 'top', className = '' }: TooltipProps) {
  const position =
    side === 'top'
      ? 'bottom-full left-1/2 mb-2 -translate-x-1/2'
      : 'top-full left-1/2 mt-2 -translate-x-1/2'
  return (
    <span className={`group relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-plum px-2 py-1 text-xs font-medium text-white opacity-0 shadow-pop transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${position}`}
      >
        {label}
      </span>
    </span>
  )
}
