import { QueryClient } from '@tanstack/react-query'
import { shouldRetryRequest } from '../services/apiErrorMeta.ts'

// QueryClient único do app. Vive em módulo próprio para que o store de
// autenticação possa limpar o cache no logout (evita vazar dados de um
// usuário para o próximo no mesmo dispositivo).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 503/429 com Retry-After não são repetidos às cegas (pool indisponível
      // não melhora em 1 retry imediato). Erros de rede seguem com 1 retry.
      retry: shouldRetryRequest,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})
