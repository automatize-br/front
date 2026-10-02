import { describe, it, expect, beforeEach, vi } from 'vitest'

import { adminApi } from './adminApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), put: vi.fn(), post: vi.fn() },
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
})
