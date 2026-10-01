import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IUser } from '../types/user.ts'

export interface IUpdateMePayload {
  name?: string
  lastName?: string
  phone?: string
  cpfCnpj?: string
  company?: { name?: string | null; cnpj?: string | null }
  address?: {
    cep?: string | null
    street?: string | null
    number?: string | null
    district?: string | null
    city?: string | null
    state?: string | null
  }
}

export const userApi = {
  async updateMe(payload: IUpdateMePayload): Promise<IUser> {
    const response = await apiClient.put<ApiSuccess<IUser>>('/user/me', payload)
    return response.data.data
  },

  async updatePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const response = await apiClient.put<ApiSuccess<{ message: string }>>('/user/me/password', {
      currentPassword,
      newPassword,
    })
    return response.data.data
  },

  async deleteMe(): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>('/user/me')
    return response.data.data
  },
}
