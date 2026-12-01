import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuthenticationStore } from '../stores/authenticationStore.ts'
import { isPlanLess } from '../types/plan.ts'

// Rotas liberadas para quem ainda NÃO tem plano (escolher plano / ver conta)
const NO_PLAN_ALLOWED_PATHS = ['/subscription', '/planos', '/account']

// ============================================================================
// Guardas de rota. Regra: NENHUM conteúdo (nem o layout, nem dados
// persistidos do usuário) aparece antes da sessão ser VALIDADA no backend.
// Ter um token salvo no localStorage não basta — é preciso que o status seja
// 'authenticated' (resultado de GET /user/me, spec §8).
// ============================================================================

// Bloqueio exibido enquanto a sessão persistida é validada (sem conteúdo da app)
export function SessionGate() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-canvas"
      role="status"
      aria-live="polite"
      aria-label="Validando sessão"
    >
      <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
    </div>
  )
}

// Protege rotas autenticadas: só renderiza com sessão VALIDADA.
// Sem plano ativo, o usuário é levado para a escolha do plano (nada de Free).
export function ProtectedRoute() {
  const accessToken = useAuthenticationStore((state) => state.accessToken)
  const sessionStatus = useAuthenticationStore((state) => state.sessionStatus)
  const user = useAuthenticationStore((state) => state.user)
  const location = useLocation()

  if (sessionStatus === 'authenticated') {
    if (user?.mustChangePassword === true) {
      if (!location.pathname.startsWith('/trocar-senha')) return <Navigate to="/trocar-senha" replace />
      return <Outlet />
    }
    const allowedWithoutPlan = NO_PLAN_ALLOWED_PATHS.some((path) => location.pathname.startsWith(path))
    if (isPlanLess(user?.level) && !allowedWithoutPlan) return <Navigate to="/subscription" replace />
    return <Outlet />
  }
  // Token salvo mas ainda sem validação → bloqueia (não mostra conteúdo)
  if (accessToken && sessionStatus !== 'unauthenticated') return <SessionGate />
  return <Navigate to="/login" replace />
}

// Rotas ADMIN: exige sessão validada + nível 'admin'. É só UX — a fronteira
// real de autorização é o middleware da API (requireAdmin).
export function AdminRoute() {
  const sessionStatus = useAuthenticationStore((state) => state.sessionStatus)
  const user = useAuthenticationStore((state) => state.user)

  if (sessionStatus !== 'authenticated') return <SessionGate />
  if (user?.level !== 'admin') return <Navigate to="/dashboard" replace />
  return <Outlet />
}

// Rotas públicas (auth): autenticado e validado → /dashboard
export function GuestRoute() {
  const accessToken = useAuthenticationStore((state) => state.accessToken)
  const sessionStatus = useAuthenticationStore((state) => state.sessionStatus)

  if (sessionStatus === 'authenticated') return <Navigate to="/dashboard" replace />
  // Evita piscar o formulário de login para quem tem sessão a validar
  if (accessToken && sessionStatus !== 'unauthenticated') return <SessionGate />
  return <Outlet />
}
