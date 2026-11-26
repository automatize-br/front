import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { useAuthenticationStore } from '../stores/authenticationStore.ts'
import type { ApiFailure, NormalizedApiError } from '../types/api.ts'

// Base: VITE_API_URL (produção) ou proxy do Vite '/api' → localhost:2222 (dev)
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

// timeout 30s global; sync de grupos pode levar mais (Uazapi lento)
const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 30_000 })

// Attach do Bearer token em toda requisição
apiClient.interceptors.request.use((config) => {
  const token = useAuthenticationStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Converte erro axios/API ({ success:false, message, code }) em erro normalizado
export function toApiError(error: unknown): NormalizedApiError {
  const axiosError = error as AxiosError<ApiFailure>
  const data = axiosError?.response?.data
  // Sem resposta = conexão caiu no meio (gateway fechou, rede, CORS em página de
  // erro do proxy). O axios chama isso de "Network Error" — em inglês e sem
  // contexto. Traduz para algo acionável: a busca pode ter sido concluída no
  // servidor (fica em cache), então tentar de novo costuma ser instantâneo.
  const isNetworkFailure = !axiosError?.response && axiosError?.code === 'ERR_NETWORK'
  return {
    message: isNetworkFailure
      ? 'A conexão com o servidor caiu durante a busca. Tente novamente — o resultado pode já estar pronto.'
      : data?.message || axiosError?.message || 'Unexpected error',
    status: axiosError?.response?.status ?? 0,
    code: data?.code ?? axiosError?.code ?? 'UNKNOWN',
    ...(data?.errors !== undefined ? { errors: data.errors } : {}),
    ...(data?.emailSent !== undefined ? { emailSent: data.emailSent } : {}),
  }
}

// Refresh single-flight: 401s concorrentes disparam UM único /user/refresh.
// Usa axios cru (fora dos interceptors) para evitar loop infinito.
let refreshPromise: Promise<string | null> | null = null

async function refreshSession(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async (): Promise<string | null> => {
      const { refreshToken, setTokens, clearSession } = useAuthenticationStore.getState()
      if (!refreshToken) return null
      try {
        const response = await axios.post(`${API_BASE_URL}/user/refresh`, { refreshToken }, { timeout: 15_000 })
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const tokens = (response.data as any)?.data as { accessToken?: string; refreshToken?: string } | undefined
        if (!tokens?.accessToken || !tokens?.refreshToken) return null
        setTokens(tokens.accessToken, tokens.refreshToken)
        return tokens.accessToken
      } catch {
        // Refresh falhou (expirado/revogado/reuso) — sessão encerrada.
        // O ProtectedRoute redireciona para /login na mudança do store.
        clearSession()
        toast.error('Sua sessão expirou — entre novamente.')
        return null
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const status = error.response?.status
    const url = original?.url ?? ''
    const isAuthRoute = url.includes('/user/login') || url.includes('/user/refresh')

    // Access token expirado → tenta refresh e repete a request uma única vez
    if (status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true
      const newToken = await refreshSession()
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`
        return apiClient(original)
      }
    }
    return Promise.reject(error)
  },
)

export default apiClient
