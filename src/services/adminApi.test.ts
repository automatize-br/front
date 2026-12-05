import { describe, it, expect, beforeEach, vi } from 'vitest'

import { adminApi } from './adminApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const mocked = vi.mocked(apiClient)

function ok(data: unknown): never {
  return { data: { success: true, data } } as never
}

describe('adminApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listUsers monta a query string e chama GET /admin/users', async () => {
    mocked.get.mockResolvedValue(ok({ items: [], total: 0, page: 2, limit: 20, totalPages: 0 }))

    await adminApi.listUsers({ page: 2, status: 'A', level: 'pro', search: 'ana' })

    expect(mocked.get).toHaveBeenCalledWith('/admin/users?page=2&status=A&level=pro&search=ana')
  })

  it('listUsers sem filtros não adiciona query string', async () => {
    mocked.get.mockResolvedValue(ok({ items: [], total: 0, page: 1, limit: 20, totalPages: 0 }))
    await adminApi.listUsers()
    expect(mocked.get).toHaveBeenCalledWith('/admin/users')
  })

  it('updateLevel envia PUT com giftDays quando informado (e-mail codificado)', async () => {
    mocked.put.mockResolvedValue(ok({ userId: 'u1' }))

    await adminApi.updateLevel('ana@example.com', 'gift', 30)

    expect(mocked.put).toHaveBeenCalledWith('/admin/users/ana%40example.com/level', { level: 'gift', giftDays: 30 })
  })

  it('deactivate chama POST /admin/users/:email/deactivate', async () => {
    mocked.post.mockResolvedValue(ok({ user: { userId: 'u1' }, tokensRevoked: true }))

    const result = await adminApi.deactivate('ana@example.com')

    expect(mocked.post).toHaveBeenCalledWith('/admin/users/ana%40example.com/deactivate')
    expect(result.tokensRevoked).toBe(true)
  })

  it('getSubscription chama GET /admin/users/:email/subscription', async () => {
    mocked.get.mockResolvedValue(ok({ hasSubscription: false }))

    await adminApi.getSubscription('ana@example.com')

    expect(mocked.get).toHaveBeenCalledWith('/admin/users/ana%40example.com/subscription')
  })

  it('listCatalogProducts chama GET /admin/catalog/products', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await adminApi.listCatalogProducts()
    expect(mocked.get).toHaveBeenCalledWith('/admin/catalog/products')
  })

  it('syncCatalog chama POST /admin/catalog/products/sync', async () => {
    mocked.post.mockResolvedValue(ok({ synced: 2 }))
    const result = await adminApi.syncCatalog()
    expect(mocked.post).toHaveBeenCalledWith('/admin/catalog/products/sync')
    expect(result.synced).toBe(2)
  })

  it('updateCatalogProduct chama PATCH /admin/catalog/products/:code', async () => {
    mocked.patch.mockResolvedValue(ok({ productCode: 'PPP1' }))
    await adminApi.updateCatalogProduct('PPP1', { active: false })
    expect(mocked.patch).toHaveBeenCalledWith('/admin/catalog/products/PPP1', { active: false })
  })

  it('removeCatalogProduct chama DELETE /admin/catalog/products/:code', async () => {
    mocked.delete.mockResolvedValue(ok({ message: 'ok' }))
    await adminApi.removeCatalogProduct('PPP1')
    expect(mocked.delete).toHaveBeenCalledWith('/admin/catalog/products/PPP1')
  })

  it('setCatalogSubscription chama POST /admin/catalog/products/:code/subscription', async () => {
    mocked.post.mockResolvedValue(ok({ productCode: 'PPP1', isSubscription: true }))
    const result = await adminApi.setCatalogSubscription('PPP1')
    expect(mocked.post).toHaveBeenCalledWith('/admin/catalog/products/PPP1/subscription')
    expect(result.isSubscription).toBe(true)
  })

  it('platformCatalog chama GET /admin/platforms', async () => {
    mocked.get.mockResolvedValue(ok({ platforms: [] }))
    await adminApi.platformCatalog()
    expect(mocked.get).toHaveBeenCalledWith('/admin/platforms')
  })

  it('setPlatformActive chama PATCH /admin/platforms/:marketplace', async () => {
    mocked.patch.mockResolvedValue(ok({ platform: { marketplace: 'shopee', active: false, position: 0 } }))
    await adminApi.setPlatformActive('shopee', false)
    expect(mocked.patch).toHaveBeenCalledWith('/admin/platforms/shopee', { active: false })
  })

  it('reorderPlatforms chama POST /admin/platforms/reorder com a ordem', async () => {
    mocked.post.mockResolvedValue(ok({ platforms: [] }))
    await adminApi.reorderPlatforms(['shopee', 'amazon'])
    expect(mocked.post).toHaveBeenCalledWith('/admin/platforms/reorder', { order: ['shopee', 'amazon'] })
  })

})
