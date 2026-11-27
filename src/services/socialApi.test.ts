import { describe, it, expect, beforeEach, vi } from 'vitest'

import { socialApi } from './socialApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const mocked = vi.mocked(apiClient)

function ok(data: unknown): never {
  return { data: { success: true, data } } as never
}

describe('socialApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getStatus chama GET /social/status', async () => {
    mocked.get.mockResolvedValue(ok({ enabled: true, provider: 'mock', platforms: [] }))
    const result = await socialApi.getStatus()
    expect(mocked.get).toHaveBeenCalledWith('/social/status')
    expect(result.enabled).toBe(true)
  })

  it('listAccounts sem plataforma não envia params', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await socialApi.listAccounts()
    expect(mocked.get).toHaveBeenCalledWith('/social/accounts', {})
  })

  it('listAccounts com plataforma envia params', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await socialApi.listAccounts('instagram')
    expect(mocked.get).toHaveBeenCalledWith('/social/accounts', { params: { platform: 'instagram' } })
  })

  it('startOAuth envia POST com withCredentials (cookie nonce)', async () => {
    mocked.post.mockResolvedValue(
      ok({ authUrl: 'https://mock.social/oauth?state=s', expiresAt: '', redirectUri: '', provider: 'mock', platform: 'instagram' }),
    )
    await socialApi.startOAuth('instagram')
    expect(mocked.post).toHaveBeenCalledWith(
      '/social/oauth/start',
      { platform: 'instagram' },
      { withCredentials: true },
    )
  })

  it('completeOAuth envia o ticket', async () => {
    mocked.post.mockResolvedValue(ok({ socialAccountId: 'acc-1' }))
    await socialApi.completeOAuth('ticket-1')
    expect(mocked.post).toHaveBeenCalledWith('/social/oauth/complete', { ticket: 'ticket-1' })
  })

  it('mockCallback chama o callback público com params e withCredentials', async () => {
    mocked.get.mockResolvedValue(ok({ ticket: 'ticket-1', platform: 'instagram', provider: 'mock', expiresAt: '' }))
    await socialApi.mockCallback('state-1')
    expect(mocked.get).toHaveBeenCalledWith('/social/oauth/callback', {
      params: { state: 'state-1', code: 'mock-code', format: 'json' },
      withCredentials: true,
    })
  })

  it('disconnect chama DELETE /social/accounts/:id', async () => {
    mocked.delete.mockResolvedValue(ok({ socialAccountId: 'acc-1', platform: 'instagram', disconnected: true }))
    await socialApi.disconnect('acc-1')
    expect(mocked.delete).toHaveBeenCalledWith('/social/accounts/acc-1')
  })

  it('getAgency chama GET /social/agency', async () => {
    mocked.get.mockResolvedValue(ok({ enabled: true, feePercent: 10, links: [], earnings: {} }))
    const result = await socialApi.getAgency()
    expect(mocked.get).toHaveBeenCalledWith('/social/agency')
    expect(result.feePercent).toBe(10)
  })

  it('requestAgencyLink envia plataforma, handle e aceite', async () => {
    mocked.post.mockResolvedValue(ok({ agencyLinkId: 'link-1', platform: 'tiktok' }))
    await socialApi.requestAgencyLink({
      platform: 'tiktok',
      handle: '@loja',
      acceptContract: true,
    })
    expect(mocked.post).toHaveBeenCalledWith('/social/agency/link', {
      platform: 'tiktok',
      handle: '@loja',
      acceptContract: true,
    })
  })
})
