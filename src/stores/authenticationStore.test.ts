import { describe, it, expect, beforeEach, vi } from 'vitest'

import { authenticationApi } from '../services/authenticationApi.ts'
import { useAuthenticationStore } from './authenticationStore.ts'
import type { IUser } from '../types/user.ts'

// O store é o ponto ÚNICO de login/logout e do gate de sessão (`sessionStatus`).
vi.mock('../services/authenticationApi.ts', () => ({
  authenticationApi: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
}))

const mockedApi = vi.mocked(authenticationApi)

const USER = { userId: 'u1', name: 'Ana', email: 'ana@example.com' } as unknown as IUser

function resetStore(): void {
  useAuthenticationStore.setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    sessionStatus: 'idle',
  })
}

describe('authenticationStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetStore()
  })

  it('login guarda usuário + tokens e marca a sessão como autenticada', async () => {
    mockedApi.login.mockResolvedValue({ user: USER, accessToken: 'a1', refreshToken: 'r1' } as never)

    const user = await useAuthenticationStore.getState().login('ana@example.com', 'senha123')

    expect(user).toEqual(USER)
    const state = useAuthenticationStore.getState()
    expect(state.user).toEqual(USER)
    expect(state.accessToken).toBe('a1')
    expect(state.refreshToken).toBe('r1')
    expect(state.sessionStatus).toBe('authenticated')
  })

  it('register faz auto-login após o cadastro', async () => {
    mockedApi.register.mockResolvedValue(USER as never)
    mockedApi.login.mockResolvedValue({ user: USER, accessToken: 'a2', refreshToken: 'r2' } as never)

    await useAuthenticationStore.getState().register({
      name: 'Ana',
      lastName: 'Silva',
      email: 'ana@example.com',
      password: 'senha123',
    })

    expect(mockedApi.register).toHaveBeenCalledTimes(1)
    expect(mockedApi.login).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'senha123' })
    expect(useAuthenticationStore.getState().sessionStatus).toBe('authenticated')
  })

  it('logout limpa a sessão e envia o refresh token ao backend', async () => {
    useAuthenticationStore.setState({ user: USER, accessToken: 'a1', refreshToken: 'r1', sessionStatus: 'authenticated' })
    mockedApi.logout.mockResolvedValue(undefined as never)

    await useAuthenticationStore.getState().logout()

    expect(mockedApi.logout).toHaveBeenCalledWith('r1')
    const state = useAuthenticationStore.getState()
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.sessionStatus).toBe('unauthenticated')
  })

  it('logout NÃO falha se o backend estiver indisponível', async () => {
    useAuthenticationStore.setState({ accessToken: 'a1', refreshToken: 'r1', sessionStatus: 'authenticated' })
    mockedApi.logout.mockRejectedValue(new Error('offline'))

    await expect(useAuthenticationStore.getState().logout()).resolves.toBeUndefined()
    expect(useAuthenticationStore.getState().sessionStatus).toBe('unauthenticated')
  })

  it('setTokens (refresh do interceptor) marca como autenticado; clearSession limpa', () => {
    useAuthenticationStore.getState().setTokens('a3', 'r3')
    expect(useAuthenticationStore.getState().sessionStatus).toBe('authenticated')
    expect(useAuthenticationStore.getState().accessToken).toBe('a3')

    useAuthenticationStore.getState().clearSession()
    expect(useAuthenticationStore.getState().sessionStatus).toBe('unauthenticated')
    expect(useAuthenticationStore.getState().accessToken).toBeNull()
  })

  it('validateSession sem token → unauthenticated (não chama a API)', async () => {
    await useAuthenticationStore.getState().validateSession()

    expect(mockedApi.me).not.toHaveBeenCalled()
    expect(useAuthenticationStore.getState().sessionStatus).toBe('unauthenticated')
  })

  it('validateSession confirma a sessão persistida', async () => {
    useAuthenticationStore.setState({ accessToken: 'a1', refreshToken: 'r1', sessionStatus: 'idle' })
    mockedApi.me.mockResolvedValue(USER as never)

    await useAuthenticationStore.getState().validateSession()

    expect(useAuthenticationStore.getState().user).toEqual(USER)
    expect(useAuthenticationStore.getState().sessionStatus).toBe('authenticated')
  })

  it('validateSession falhou → limpa a sessão (nada protegido aparece)', async () => {
    useAuthenticationStore.setState({
      user: USER,
      accessToken: 'expirado',
      refreshToken: 'r1',
      sessionStatus: 'idle',
    })
    mockedApi.me.mockRejectedValue(new Error('401'))

    await useAuthenticationStore.getState().validateSession()

    const state = useAuthenticationStore.getState()
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.sessionStatus).toBe('unauthenticated')
  })

  it('validateSession é SINGLE-FLIGHT (chamadas concorrentes → 1 requisição)', async () => {
    useAuthenticationStore.setState({ accessToken: 'a1', refreshToken: 'r1', sessionStatus: 'idle' })
    mockedApi.me.mockResolvedValue(USER as never)

    await Promise.all([
      useAuthenticationStore.getState().validateSession(),
      useAuthenticationStore.getState().validateSession(),
      useAuthenticationStore.getState().validateSession(),
    ])

    expect(mockedApi.me).toHaveBeenCalledTimes(1)
  })
})
