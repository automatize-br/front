import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IPaginated } from '../types/marketplace.ts'
import type {
  ICompatibleCoupons,
  ICoupon,
  ICouponCreate,
  ICouponFilters,
  ICouponLink,
  ICouponUpdate,
} from '../types/coupon.ts'
import type { Marketplace } from '../types/marketplace.ts'

// ============================================================================
// Cupons — CRUD em /coupons (lista paginada + criação/edição/exclusão).
// ============================================================================

export const couponApi = {
  async getAll(filters?: ICouponFilters): Promise<IPaginated<ICoupon>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<ICoupon>>>('/coupons', {
      params: { ...filters },
    })
    return response.data.data
  },

  async compatible(productId: string): Promise<ICompatibleCoupons> {
    const response = await apiClient.get<ApiSuccess<ICompatibleCoupons>>('/coupons/compatible', {
      params: { productId },
    })
    return response.data.data
  },

  async getById(couponId: string): Promise<ICoupon> {
    const response = await apiClient.get<ApiSuccess<ICoupon>>(`/coupons/${couponId}`)
    return response.data.data
  },

  async create(data: ICouponCreate): Promise<ICoupon> {
    const response = await apiClient.post<ApiSuccess<ICoupon>>('/coupons', data)
    return response.data.data
  },

  async update(couponId: string, data: ICouponUpdate): Promise<ICoupon> {
    const response = await apiClient.patch<ApiSuccess<ICoupon>>(`/coupons/${couponId}`, data)
    return response.data.data
  },

  async remove(couponId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/coupons/${couponId}`)
    return response.data.data
  },

  async listLinks(): Promise<ICouponLink[]> {
    const response = await apiClient.get<ApiSuccess<{ items: ICouponLink[] }>>('/coupons/links')
    return response.data.data.items
  },

  async createLink(data: { marketplace: Marketplace; url: string }): Promise<ICouponLink> {
    const response = await apiClient.post<ApiSuccess<ICouponLink>>('/coupons/links', data)
    return response.data.data
  },

  async convertLink(couponLinkId: string): Promise<ICouponLink> {
    const response = await apiClient.post<ApiSuccess<ICouponLink>>(`/coupons/links/${couponLinkId}/convert`)
    return response.data.data
  },

  async removeLink(couponLinkId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/coupons/links/${couponLinkId}`)
    return response.data.data
  },
}
