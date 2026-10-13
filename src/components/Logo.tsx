// ============================================================================
// Logo Vupia — imagens oficiais em /public (webp).
// variant: 'color' alterna conforme o tema; 'white' para fundos escuros.
// ============================================================================

type LogoSize = 'sm' | 'md' | 'lg'

interface LogoProps {
  size?: LogoSize
  variant?: 'color' | 'white'
  showWordmark?: boolean
  className?: string
}

const HEIGHT: Record<LogoSize, string> = {
  sm: 'h-6',
  md: 'h-7',
  lg: 'h-9',
}

export default function Logo({
  size = 'md',
  variant = 'color',
  showWordmark = true,
  className = '',
}: LogoProps) {
  return (
    <span className={`flex items-center ${className}`}>
      {showWordmark === false ? (
        <img src="/logo.webp" alt="Vupia" className={`${HEIGHT[size]} w-auto shrink-0`} />
      ) : variant === 'white' ? (
        <img src="/logo-extended.webp" alt="Vupia" className={`${HEIGHT[size]} w-auto`} />
      ) : (
        <>
          <img src="/logo-extended-dark.webp" alt="Vupia" className={`${HEIGHT[size]} w-auto dark:hidden`} />
          <img src="/logo-extended.webp" alt="Vupia" className={`${HEIGHT[size]} hidden w-auto dark:block`} />
        </>
      )}
    </span>
  )
}
