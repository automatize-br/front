import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IStoreProduct, IStorePurchase } from '../types/store.ts'

// ============================================================================
// Loja — catálogo (planos + números adicionais) e compras do usuário.
// Fonte: API (`/store/products`, `/store/purchases`), que lê o catálogo/ledger
// da PerfectPay. Nada de catálogo hardcoded no front.
// ============================================================================

export const storeApi = {
  async getProducts(): Promise<IStoreProduct[]> {
    const response = await apiClient.get<ApiSuccess<{ products: IStoreProduct[] }>>('/store/products')
    return response.data.data.products
  },

  async getPurchases(): Promise<IStorePurchase[]> {
    const response = await apiClient.get<ApiSuccess<{ purchases: IStorePurchase[] }>>('/store/purchases')
    return response.data.data.purchases
  },
}
