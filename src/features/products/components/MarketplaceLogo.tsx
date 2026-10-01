import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import { PLATFORM_LOGOS } from '../../settings/platformLogos.ts'

// ============================================================================
// MarketplaceLogo — logo do marketplace (fallback: inicial). Compartilhado
// entre "Explorar ofertas" e "Minhas ofertas".
// ============================================================================

export default function MarketplaceLogo({ marketplace }: { marketplace: Marketplace }) {
  const logo = PLATFORM_LOGOS[marketplace]
  return (
    <span className="grid size-4 shrink-0 place-items-center overflow-hidden rounded">
      {logo ? (
        <img src={logo} alt="" aria-hidden className="size-4 object-contain" />
      ) : (
        <span className="grid size-4 place-items-center rounded bg-hover text-[8px] font-bold text-muted">
          {MARKETPLACE_LABELS[marketplace].slice(0, 1)}
        </span>
      )}
    </span>
  )
}
