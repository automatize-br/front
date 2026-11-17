import { describe, it, expect, beforeEach, vi } from 'vitest'

import { planApi } from './planApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const mocked = vi.mocked(apiClient)

function ok(data: unknown): never {
  return { data: { success: true, data } } as never
}

describe('planApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getCheckout chama GET /plans/checkout (público)', async () => {
    mocked.get.mockResolvedValue(ok({ checkoutUrl: null, productCode: null, name: null, active: false }))
    await planApi.getCheckout()
    expect(mocked.get).toHaveBeenCalledWith('/plans/checkout')
  })

  it('getAllPlans lista TODOS os planos (active=false)', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await planApi.getAllPlans()
    expect(mocked.get).toHaveBeenCalledWith('/plans?active=false')
  })

  it('updatePlan chama PUT /plans/:planId com o patch', async () => {
    mocked.put.mockResolvedValue(ok({ planId: 'p1' }))
    await planApi.updatePlan('p1', { active: false, priceCents: 9900 })
    expect(mocked.put).toHaveBeenCalledWith('/plans/p1', { active: false, priceCents: 9900 })
  })

  it('setPlanSubscription chama POST /plans/:planId/subscription', async () => {
    mocked.post.mockResolvedValue(ok({ planId: 'p1', isSubscription: true }))
    const result = await planApi.setPlanSubscription('p1')
    expect(mocked.post).toHaveBeenCalledWith('/plans/p1/subscription')
    expect(result.isSubscription).toBe(true)
  })

  it('deletePlan chama DELETE /plans/:planId', async () => {
    mocked.delete.mockResolvedValue(ok({ deleted: true }))
    const result = await planApi.deletePlan('p1')
    expect(mocked.delete).toHaveBeenCalledWith('/plans/p1')
    expect(result.deleted).toBe(true)
  })
})
