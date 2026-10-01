import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import AppRoutes from './routes.tsx'
import { SessionGate } from '../components/RouteGuards.tsx'
import { useAuthenticationStore } from '../stores/authenticationStore.ts'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})

export default function App() {
  const accessToken = useAuthenticationStore((state) => state.accessToken)
  const sessionStatus = useAuthenticationStore((state) => state.sessionStatus)
  const validateSession = useAuthenticationStore((state) => state.validateSession)

  // Revalida a sessão persistida ANTES de renderizar qualquer rota
  useEffect(() => {
    void validateSession()
  }, [validateSession])

  // Sessão persistida aguardando validação → bloqueia a aplicação inteira
  // (nunca renderiza rotas, layout ou dados do usuário antes de confirmar)
  const isCheckingSession =
    Boolean(accessToken) && sessionStatus !== 'authenticated' && sessionStatus !== 'unauthenticated'

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {isCheckingSession ? <SessionGate /> : <AppRoutes />}
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  )
}
