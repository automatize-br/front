import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPaginated } from '../types/marketplace.ts'
import type { IProduct, IProductCreate, IProductFilters, ISegment, ProductStatus } from '../types/product.ts'

// Campos editáveis de um produto já salvo (o PATCH também aceita status).
export type IProductUpdate = Partial<IProductCreate> & { status?: ProductStatus }

export const productApi = {
  async getAll(filters?: IProductFilters): Promise<IPaginated<IProduct>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IProduct>>>('/products', {
      params: { ...filters },
    })
    return response.data.data
  },

  async getById(productId: string): Promise<IProduct> {
    const response = await apiClient.get<ApiSuccess<IProduct>>(`/products/${productId}`)
    return response.data.data
  },

  async create(data: IProductCreate): Promise<IProduct> {
    const response = await apiClient.post<ApiSuccess<IProduct>>('/products', data)
    return response.data.data
  },

  async update(productId: string, data: IProductUpdate): Promise<IProduct> {
    const response = await apiClient.patch<ApiSuccess<IProduct>>(`/products/${productId}`, data)
    return response.data.data
  },

  async toggleFavorite(productId: string): Promise<IProduct> {
    const response = await apiClient.post<ApiSuccess<IProduct>>(`/products/${productId}/favorite`)
    return response.data.data
  },

  async remove(productId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/products/${productId}`)
    return response.data.data
  },

  async removeAll(): Promise<{ deleted: number }> {
    const response = await apiClient.delete<ApiSuccess<{ deleted: number }>>('/products')
    return response.data.data
  },

  /** Remove TODAS das salvas (desfavorita) — mantém no catálogo. */
  async clearSaved(): Promise<{ removed: number }> {
    const response = await apiClient.delete<ApiSuccess<{ removed: number }>>('/products/saved')
    return response.data.data
  },
}

export const segmentApi = {
  async getAll(): Promise<ISegment[]> {
    const response = await apiClient.get<ApiSuccess<ISegment[]>>('/segments')
    return response.data.data
  },

  async create(name: string, description?: string): Promise<ISegment> {
    const response = await apiClient.post<ApiSuccess<ISegment>>('/segments', { name, description })
    return response.data.data
  },

  async update(segmentId: string, data: { name?: string; description?: string | null }): Promise<ISegment> {
    const response = await apiClient.patch<ApiSuccess<ISegment>>(`/segments/${segmentId}`, data)
    return response.data.data
  },

  async remove(segmentId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/segments/${segmentId}`)
    return response.data.data
  },
}
