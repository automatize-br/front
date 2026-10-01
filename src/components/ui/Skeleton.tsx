// ============================================================================
// Skeleton — placeholder de carregamento (pulse) no padrão Vupia.
// ============================================================================

interface SkeletonProps {
  className?: string
}

export default function Skeleton({ className = '' }: SkeletonProps) {
  return <div className={`animate-pulse rounded-lg bg-hover ${className}`} aria-hidden />
}
