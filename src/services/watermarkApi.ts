import type { AxiosError } from 'axios'
import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IWatermarkSettings, IWatermarkSettingsInput } from '../types/watermark.ts'

export const watermarkApi = {
  async getSettings(): Promise<IWatermarkSettings> {
    const response = await apiClient.get<ApiSuccess<IWatermarkSettings>>('/watermark/settings')
    return response.data.data
  },

  async saveSettings(settings: IWatermarkSettingsInput): Promise<IWatermarkSettings> {
    const response = await apiClient.put<ApiSuccess<IWatermarkSettings>>('/watermark/settings', settings)
    return response.data.data
  },

  async uploadLogo(file: File): Promise<IWatermarkSettings> {
    const formData = new FormData()
    formData.append('logo', file)
    const response = await apiClient.post<ApiSuccess<IWatermarkSettings>>('/watermark/logo', formData)
    return response.data.data
  },

  async deleteLogo(): Promise<IWatermarkSettings> {
    const response = await apiClient.delete<ApiSuccess<IWatermarkSettings>>('/watermark/logo')
    return response.data.data
  },

  async getLogoBlobUrl(): Promise<string | null> {
    try {
      const response = await apiClient.get<Blob>('/watermark/logo', { responseType: 'blob' })
      return URL.createObjectURL(response.data)
    } catch (error) {
      const axiosError = error as AxiosError
      if (axiosError.response?.status === 404) return null
      throw error
    }
  },
}
