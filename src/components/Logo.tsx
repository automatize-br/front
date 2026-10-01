// ============================================================================
// Logo Vupia — marca em duas partes: o "v" (framboesa) e o wordmark "vupia".
// variant: 'color' (fundos claros) | 'white' (fundos escuros/ameixa).
// ============================================================================

type LogoSize = 'sm' | 'md' | 'lg'

interface LogoProps {
  size?: LogoSize
  variant?: 'color' | 'white'
  showWordmark?: boolean
  className?: string
}

const MARK_SIZE: Record<LogoSize, string> = {
  sm: 'size-5',
  md: 'size-6',
  lg: 'size-8',
}

const TEXT_SIZE: Record<LogoSize, string> = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
}

// Marca: "v" chevron arredondado (framboesa nos dois fundos)
export function VupiaMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M4.8 6.8 12 17.6l7.2-10.8"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Logo({
  size = 'md',
  variant = 'color',
  showWordmark = true,
  className = '',
}: LogoProps) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <VupiaMark className={`${MARK_SIZE[size]} shrink-0 text-primary`} />
      {showWordmark && (
        <span
          className={`${TEXT_SIZE[size]} font-bold lowercase leading-none tracking-tight ${
            variant === 'white' ? 'text-white' : 'text-primary'
          }`}
        >
          vupia
        </span>
      )}
    </span>
  )
}
