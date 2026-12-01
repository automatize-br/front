import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IShowcase } from '../types/showcase.ts'

// ============================================================================
// Vitrines — CRUD (nome). Quota = limite efetivo de números (validada na API).
// ============================================================================

export const showcaseApi = {
  async list(): Promise<IShowcase[]> {
    const response = await apiClient.get<ApiSuccess<{ showcases: IShowcase[] }>>('/showcases')
    return response.data.data.showcases
  },

  async create(name: string): Promise<IShowcase> {
    const response = await apiClient.post<ApiSuccess<{ showcase: IShowcase }>>('/showcases', { name })
    return response.data.data.showcase
  },

  async rename(id: string, name: string): Promise<IShowcase> {
    const response = await apiClient.patch<ApiSuccess<{ showcase: IShowcase }>>(`/showcases/${id}`, { name })
    return response.data.data.showcase
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/showcases/${id}`)
  },

  // O4 — ofertas (produtos) da vitrine
  async setProducts(id: string, productIds: string[]): Promise<IShowcase> {
    const response = await apiClient.patch<ApiSuccess<{ showcase: IShowcase }>>(`/showcases/${id}/products`, { productIds })
    return response.data.data.showcase
  },
}
