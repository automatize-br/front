import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authenticationApi } from '../services/authenticationApi.ts'
import { queryClient } from '../app/queryClient.ts'
import type { IUser, IRegisterPayload } from '../types/user.ts'

// Estado de autenticação centralizado (spec §8): tokens + usuário persistidos
// em localStorage; login/register/logout em um único lugar.
//
// sessionStatus garante que NADA protegido apareça antes da validação:
//   'idle'            → app recém-carregado, sessão persistida ainda não validada
//   'validating'      → GET /user/me em andamento (refresh automático no 401)
//   'authenticated'   → backend confirmou a sessão (token válido de fato)
//   'unauthenticated' → sem sessão, ou validação falhou
export type SessionStatus = 'idle' | 'validating' | 'authenticated' | 'unauthenticated'

interface AuthenticationState {
  user: IUser | null
  accessToken: string | null
  refreshToken: string | null
  sessionStatus: SessionStatus
  login: (email: string, password: string) => Promise<IUser>
  register: (payload: IRegisterPayload) => Promise<IUser>
  logout: () => Promise<void>
  setTokens: (accessToken: string, refreshToken: string) => void
  setUser: (user: IUser) => void
  clearSession: () => void
  validateSession: () => Promise<void>
}

// Single-flight: montagem dupla (StrictMode) ou chamadas concorrentes disparam
// UMA única validação de sessão.
let validatePromise: Promise<void> | null = null

export const useAuthenticationStore = create<AuthenticationState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      sessionStatus: 'idle',

      async login(email, password) {
        const result = await authenticationApi.login({ email, password })
        set({
          user: result.user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          sessionStatus: 'authenticated',
        })
        // Sessão nova: descarta qualquer cache da sessão anterior
        queryClient.clear()
        return result.user
      },

      async register(payload) {
        // NÃO faz auto-login: o usuário precisa ASSINAR (checkout) antes de
        // entrar — o login só é liberado com assinatura ativa.
        return authenticationApi.register(payload)
      },

      async logout() {
        const refreshToken = get().refreshToken
        if (refreshToken) {
          await authenticationApi.logout(refreshToken).catch(() => undefined)
        }
        set({ user: null, accessToken: null, refreshToken: null, sessionStatus: 'unauthenticated' })
        // Não deixa dados do usuário no cache para a próxima sessão
        queryClient.clear()
      },

      setTokens(accessToken, refreshToken) {
        // Chamado pelo interceptor após um refresh bem-sucedido
        set({ accessToken, refreshToken, sessionStatus: 'authenticated' })
      },

      setUser(user) {
        set({ user })
      },

      clearSession() {
        set({ user: null, accessToken: null, refreshToken: null, sessionStatus: 'unauthenticated' })
        queryClient.clear()
      },

      // Valida a sessão persistida no boot (F5): busca /me; se o access expirou
      // o interceptor renova pelo refresh. Sem sucesso → sessão limpa. Enquanto
      // isso o status fica 'validating' e os RouteGuards bloqueiam o conteúdo.
      validateSession() {
        if (!get().accessToken) {
          set({ sessionStatus: 'unauthenticated' })
          return Promise.resolve()
        }
        if (validatePromise) return validatePromise
        set({ sessionStatus: 'validating' })
        const promise = (async (): Promise<void> => {
          try {
            const user = await authenticationApi.me()
            set({ user, sessionStatus: 'authenticated' })
          } catch {
            get().clearSession()
          } finally {
            validatePromise = null
          }
        })()
        validatePromise = promise
        return promise
      },
    }),
    {
      name: 'automatize-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    },
  ),
)
