// ============================================================================
// ChipGroup — grupo de chips/seleção exclusiva-em-grupo (categorias,
// plataformas, dias da semana, grupos). Propositalmente "burro": testa sem
// montar a página inteira.
// ============================================================================

interface ChipGroupProps<T extends string> {
  options: readonly T[]
  selected: readonly T[]
  onToggle: (value: T) => void
  getLabel: (value: T) => string
  size?: 'small' | 'normal'
  className?: string
  testId?: string
  emptyMessage?: string
}

export default function ChipGroup<T extends string>({
  options,
  selected,
  onToggle,
  getLabel,
  size = 'normal',
  className = '',
  testId,
  emptyMessage,
}: ChipGroupProps<T>) {
  if (options.length === 0) {
    return emptyMessage ? <p className="text-sm text-muted">{emptyMessage}</p> : null
  }
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`} data-testid={testId}>
      {options.map((value) => {
        const active = selected.includes(value)
        return (
          <button
            key={value}
            type="button"
            onClick={() => onToggle(value)}
            aria-pressed={active}
            data-testid={testId ? `${testId}:${value}` : undefined}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              active ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
            } ${size === 'small' ? 'px-2 py-0.5' : ''}`}
          >
            {getLabel(value)}
          </button>
        )
      })}
    </div>
  )
}
