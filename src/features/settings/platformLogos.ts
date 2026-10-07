// ============================================================================
// Logos dos marketplaces (otimizados do mock). Ausente → a página usa o ícone.
// ============================================================================
import shopee from '../../assets/logos/shopee.webp'
import amazon from '../../assets/logos/amazon.webp'
import mercadoLivre from '../../assets/logos/mercado-livre.webp'
import magalu from '../../assets/logos/magalu.webp'
import aliexpress from '../../assets/logos/aliexpress.webp'
import type { Marketplace } from '../../types/marketplace.ts'

export const PLATFORM_LOGOS: Partial<Record<Marketplace, string>> = {
  shopee,
  amazon,
  mercadolivre: mercadoLivre,
  magalu,
  aliexpress,
}
