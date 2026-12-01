import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

// ============================================================================
// EmptyState — estado vazio padronizado (ícone + título + descrição + ação).
// ============================================================================

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export default function EmptyState({ icon: Icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-12 text-center ${className}`}
    >
      {Icon && <Icon className="size-10 text-muted" aria-hidden />}
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action}
    </div>
  )
}
