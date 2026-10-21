import { Check } from 'lucide-react'

// ============================================================================
// CheckIndicator — marca de seleção visual dos cards/tiles do assistente.
// ============================================================================

export default function CheckIndicator({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
        checked ? 'border-primary bg-primary text-white' : 'border-line-strong'
      }`}
    >
      {checked ? <Check className="size-3.5" /> : null}
    </span>
  )
}
