import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'

export interface IShortLinkView {
  shortLinkId: string
  slug: string
  shortUrl: string
  targetUrl: string
  kind: 'affiliate' | 'product' | 'custom' | 'system'
  label: string | null
  clicks: number
  uniqueClicks: number
  active: boolean
  expiresAt: string | null
  createdAt: string
}

export const shortLinkApi = {
  async list(): Promise<IShortLinkView[]> {
    const res = await apiClient.get<ApiSuccess<IShortLinkView[]>>('/shortlinks')
    return res.data.data
  },
  async create(data: { targetUrl: string; kind?: 'affiliate' | 'product' | 'custom'; label?: string | null }): Promise<IShortLinkView> {
    // Texto colado pode vir com quebras de linha do wrap visual → remove.
    const res = await apiClient.post<ApiSuccess<IShortLinkView>>('/shortlinks', {
      ...data,
      targetUrl: data.targetUrl.replace(/\s+/g, ''),
    })
    return res.data.data
  },
}
