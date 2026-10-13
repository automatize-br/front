import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'

export interface ICheckoutLink {
  checkoutLinkId: string
  name: string | null
  sellerId: string
  compositeCode: string
  productCode: string
  planCode: string | null
  planId: string
  checkoutUrl: string | null
  isSubscription: boolean
  commissionPct: number | null
  label: string | null
  active: boolean
}

export const checkoutLinkApi = {
  async list(): Promise<ICheckoutLink[]> {
    const res = await apiClient.get<ApiSuccess<ICheckoutLink[]>>('/admin/checkout-links')
    return res.data.data
  },
  async create(data: Partial<ICheckoutLink> & { productCode: string; planId: string }): Promise<ICheckoutLink> {
    const res = await apiClient.post<ApiSuccess<ICheckoutLink>>('/admin/checkout-links', data)
    return res.data.data
  },
  async remove(id: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<ApiSuccess<{ deleted: boolean }>>(`/admin/checkout-links/${id}`)
    return res.data.data
  },
}
