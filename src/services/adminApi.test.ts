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

  it('listScrapeRoutes chama GET /admin/scrape-routes (com filtro opcional)', async () => {
    mocked.get.mockResolvedValue(ok({ routes: [] }))
    await adminApi.listScrapeRoutes()
    expect(mocked.get).toHaveBeenCalledWith('/admin/scrape-routes')

    await adminApi.listScrapeRoutes('mercadolivre')
    expect(mocked.get).toHaveBeenCalledWith('/admin/scrape-routes?marketplace=mercadolivre')
  })

  it('createScrapeRoute chama POST /admin/scrape-routes', async () => {
    mocked.post.mockResolvedValue(ok({ route: { scrapeRouteId: 'r1' } }))
    const result = await adminApi.createScrapeRoute({ marketplace: 'mercadolivre', url: 'https://x.com' })
    expect(mocked.post).toHaveBeenCalledWith(
      '/admin/scrape-routes',
      { marketplace: 'mercadolivre', url: 'https://x.com' },
      { timeout: 60_000 },
    )
    expect(result.scrapeRouteId).toBe('r1')
  })

  it('updateScrapeRoute chama PATCH /admin/scrape-routes/:id (id codificado)', async () => {
    mocked.patch.mockResolvedValue(ok({ route: { scrapeRouteId: 'r 1' } }))
    await adminApi.updateScrapeRoute('r 1', { active: false })
    expect(mocked.patch).toHaveBeenCalledWith('/admin/scrape-routes/r%201', { active: false }, { timeout: 60_000 })
  })

  it('removeScrapeRoute chama DELETE /admin/scrape-routes/:id', async () => {
    mocked.delete.mockResolvedValue(ok({ removed: true }))
    await adminApi.removeScrapeRoute('r1')
    expect(mocked.delete).toHaveBeenCalledWith('/admin/scrape-routes/r1')
  })

  it('checkScrapeRoute chama POST /admin/scrape-routes/:id/check', async () => {
    mocked.post.mockResolvedValue(ok({ route: { scrapeRouteId: 'r1' } }))
    await adminApi.checkScrapeRoute('r1')
    expect(mocked.post).toHaveBeenCalledWith('/admin/scrape-routes/r1/check', undefined, { timeout: 60_000 })
  })

  it('checkScrapeRoutes chama POST /admin/scrape-routes/check com a plataforma', async () => {
    mocked.post.mockResolvedValue(ok({ routes: [] }))
    await adminApi.checkScrapeRoutes('amazon')
    expect(mocked.post).toHaveBeenCalledWith('/admin/scrape-routes/check', { marketplace: 'amazon' }, { timeout: 120_000 })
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

  it('listExtractorServices chama GET /admin/ai-extractor/services', async () => {
    mocked.get.mockResolvedValue(ok({ services: [] }))
    await adminApi.listExtractorServices()
    expect(mocked.get).toHaveBeenCalledWith('/admin/ai-extractor/services')
  })

  it('createExtractorService chama POST /admin/ai-extractor/services', async () => {
    mocked.post.mockResolvedValue(ok({ service: { serviceId: 's1' } }))
    const result = await adminApi.createExtractorService({ url: 'worker.x.com', keyEnv: 'KEY' })
    expect(mocked.post).toHaveBeenCalledWith('/admin/ai-extractor/services', {
      url: 'worker.x.com',
      keyEnv: 'KEY',
    })
    expect(result.serviceId).toBe('s1')
  })

  it('updateExtractorService chama PUT com id codificado', async () => {
    mocked.put.mockResolvedValue(ok({ service: { serviceId: 's 1' } }))
    await adminApi.updateExtractorService('s 1', { enabled: false })
    expect(mocked.put).toHaveBeenCalledWith('/admin/ai-extractor/services/s%201', { enabled: false })
  })

  it('removeExtractorService chama DELETE com id codificado', async () => {
    mocked.delete.mockResolvedValue(ok({ ok: true }))
    await adminApi.removeExtractorService('s/1')
    expect(mocked.delete).toHaveBeenCalledWith('/admin/ai-extractor/services/s%2F1')
  })

  it('listExtractorInstances chama GET /admin/ai-extractor/instances', async () => {
    mocked.get.mockResolvedValue(ok({ instances: [] }))
    await adminApi.listExtractorInstances()
    expect(mocked.get).toHaveBeenCalledWith('/admin/ai-extractor/instances')
  })
})
