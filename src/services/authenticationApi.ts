import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  IUser,
  ILoginPayload,
  ILoginResponse,
  IRegisterPayload,
} from '../types/user.ts'

// Rotas reais do módulo users da API (montado em /api/v1/user)
export const authenticationApi = {
  async login(payload: ILoginPayload): Promise<ILoginResponse> {
    const response = await apiClient.post<ApiSuccess<ILoginResponse>>('/user/login', payload)
    return response.data.data
  },

  async register(payload: IRegisterPayload): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>('/user/register', payload)
    return response.data.data
  },

  async logout(refreshToken: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiSuccess<{ message: string }>>('/user/logout', { refreshToken })
    return response.data.data
  },

  // Público: verificação de e-mail no cadastro (antes do checkout).
  async verifyEmail(email: string, code: string): Promise<IUser> {
    const response = await apiClient.post<ApiSuccess<IUser>>('/user/verify-email', { email, code })
    return response.data.data
  },

  async resendVerification(email: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiSuccess<{ message: string }>>('/user/resend-verification', { email })
    return response.data.data
  },

  async me(): Promise<IUser> {
    const response = await apiClient.get<ApiSuccess<IUser>>('/user/me')
    return response.data.data
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiSuccess<{ message: string }>>('/user/forgot-password', { email })
    return response.data.data
  },

  // A API espera o campo `token` (o código de 6 caracteres recebido por email)
  async resetPassword(email: string, token: string, newPassword: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiSuccess<{ message: string }>>('/user/reset-password', {
      email,
      token,
      newPassword,
    })
    return response.data.data
  },
}
