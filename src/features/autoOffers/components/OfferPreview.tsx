import Badge from '../../../components/ui/Badge.tsx'
import { formatBRL } from '../../../utils/format.ts'
import type { IAutoOfferFound } from '../../../types/autoOffer.ts'
import { labelForMarketplace } from '../helpers.ts'

// ============================================================================
// OfferPreview — prévia das ofertas que SERIAM usadas ("Pré-visualizar").
// Mostra contagem, título, plataforma e preço (centavos → BRL).
// ============================================================================

export default function OfferPreview({ offers }: { offers: IAutoOfferFound[] }) {
  return (
    <div className="mt-3 rounded-xl bg-canvas p-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Ofertas que seriam usadas ({offers.length})
      </p>
      {offers.length === 0 ? (
        <p className="text-sm text-muted">Nenhuma oferta corresponde.</p>
      ) : (
        <ul className="space-y-1.5">
          {offers.map((offer) => (
            <li key={offer.key} className="flex items-center justify-between gap-2 text-sm" data-testid={`preview:${offer.key}`}>
              <span className="min-w-0 flex-1 truncate text-ink">{offer.title}</span>
              <Badge variant="neutral">{labelForMarketplace(offer.marketplace)}</Badge>
              {offer.currentPrice !== null && <b className="text-ink">{formatBRL(offer.currentPrice)}</b>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
