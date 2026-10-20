import { describe, it, expect, beforeEach, vi } from 'vitest'

import { autoOfferApi } from './autoOfferApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const mocked = vi.mocked(apiClient)

function ok(data: unknown): never {
  return { data: { success: true, data } } as never
}

const CREATE = {
  name: 'Ofertas',
  categories: { canonical: ['eletronicos'] },
  whatsappAccountId: 'a1',
  schedule: {
    startDate: null,
    endDate: null,
    daysOfWeek: [],
    windowStart: '08:00',
    windowEnd: '22:00',
    minIntervalMinutes: 40,
    maxIntervalMinutes: 70,
    dailyPerGroup: null,
  },
}

describe('autoOfferApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list chama GET /auto-offers', async () => {
    mocked.get.mockResolvedValue(ok({ items: [], activeCount: 0, maxActive: 2 }))
    const result = await autoOfferApi.list()
    expect(mocked.get).toHaveBeenCalledWith('/auto-offers')
    expect(result.maxActive).toBe(2)
  })

  it('create chama POST /auto-offers com o payload', async () => {
    mocked.post.mockResolvedValue(ok({ autoOfferId: 'x1' }))
    await autoOfferApi.create({ ...CREATE, enabled: true })
    expect(mocked.post).toHaveBeenCalledWith('/auto-offers', { ...CREATE, enabled: true })
  })

  it('toggle chama POST /:id/toggle com { enabled }', async () => {
    mocked.post.mockResolvedValue(ok({ autoOfferId: 'x1', enabled: false }))
    await autoOfferApi.toggle('x1', false)
    expect(mocked.post).toHaveBeenCalledWith('/auto-offers/x1/toggle', { enabled: false })
  })

  it('runNow devolve o pedido 202; startPreview devolve previewId; getPreview faz polling', async () => {
    mocked.post.mockResolvedValue(ok({
      message: 'em preparação',
      runNowRequestedAt: '2026-01-01T00:00:00.000Z',
      runNowRequestId: 'r1',
    }))
    const run = await autoOfferApi.runNow('x1')
    expect(mocked.post).toHaveBeenCalledWith('/auto-offers/x1/run-now', {})
    expect(run.runNowRequestId).toBe('r1')

    mocked.post.mockResolvedValue(ok({ previewId: 'p1' }))
    expect(await autoOfferApi.startPreview({ categories: CREATE.categories, offersPerCategory: 2 })).toEqual({
      previewId: 'p1',
    })
    expect(mocked.post).toHaveBeenCalledWith('/auto-offers/preview', {
      categories: CREATE.categories,
      offersPerCategory: 2,
    })

    mocked.get.mockResolvedValue(ok({ status: 'DONE', offers: [], error: null }))
    expect(await autoOfferApi.getPreview('p1')).toEqual({ status: 'DONE', offers: [], error: null })
    expect(mocked.get).toHaveBeenCalledWith('/auto-offers/preview/p1')
  })

  it('clearOffers devolve { removed } e remove devolve { message }', async () => {
    mocked.post.mockResolvedValue(ok({ removed: 3 }))
    expect(await autoOfferApi.clearOffers('x1')).toEqual({ removed: 3 })
    mocked.delete.mockResolvedValue(ok({ message: 'Auto offer deleted' }))
    expect(await autoOfferApi.remove('x1')).toEqual({ message: 'Auto offer deleted' })
  })
})
