import { QueryClient } from '@tanstack/react-query'

// QueryClient único do app. Vive em módulo próprio para que o store de
// autenticação possa limpar o cache no logout (evita vazar dados de um
// usuário para o próximo no mesmo dispositivo).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})
