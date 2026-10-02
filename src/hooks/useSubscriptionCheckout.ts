import { useQuery } from '@tanstack/react-query'
import { planApi } from '../services/planApi.ts'

// Link de checkout da assinatura da plataforma (produto marcado no catálogo).
// Fonte única no banco — nada hardcoded no FRONT.
export function useSubscriptionCheckout() {
  return useQuery({
    queryKey: ['plans', 'checkout'],
    queryFn: planApi.getCheckout,
    staleTime: 5 * 60_000,
  })
}
