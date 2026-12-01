// ============================================================================
// Vitrines — tipos (espelham a API `/showcases`).
// ============================================================================

export interface IShowcase {
  showcaseId: string
  name: string
  whatsappAccountId: string | null
  productIds: string[]
  active: boolean
}
