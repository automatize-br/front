import { describe, it, expect, beforeEach, vi } from 'vitest'

import { engagementApi } from './engagementApi.ts'
import apiClient from './apiClient.ts'

vi.mock('./apiClient.ts', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const mocked = vi.mocked(apiClient)

function ok(data: unknown): never {
  return { data: { success: true, data } } as never
}

describe('engagementApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getStatus chama GET /engagement/status', async () => {
    mocked.get.mockResolvedValue(ok({ enabled: true, provider: 'mock', platforms: [] }))
    const result = await engagementApi.getStatus()
    expect(mocked.get).toHaveBeenCalledWith('/engagement/status')
    expect(result.enabled).toBe(true)
  })

  it('listAccounts sem plataforma não envia params', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await engagementApi.listAccounts()
    expect(mocked.get).toHaveBeenCalledWith('/engagement/accounts', {})
  })

  it('listAccounts com plataforma envia params', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await engagementApi.listAccounts('instagram')
    expect(mocked.get).toHaveBeenCalledWith('/engagement/accounts', {
      params: { platform: 'instagram' },
    })
  })

  it('startOAuth envia POST com withCredentials (cookie nonce)', async () => {
    mocked.post.mockResolvedValue(
      ok({
        authUrl: 'https://mock.engagement/oauth?state=s',
        expiresAt: '',
        redirectUri: '',
        provider: 'mock',
        platform: 'instagram',
      }),
    )
    await engagementApi.startOAuth('instagram')
    expect(mocked.post).toHaveBeenCalledWith(
      '/engagement/oauth/start',
      { platform: 'instagram' },
      { withCredentials: true },
    )
  })

  it('mockCallback chama o callback público com state e cookie', async () => {
    mocked.get.mockResolvedValue(ok({ engagementAccountId: 'acc-1' }))
    await engagementApi.mockCallback('state-1')
    expect(mocked.get).toHaveBeenCalledWith('/engagement/oauth/callback', {
      params: { state: 'state-1', code: 'mock-code', format: 'json' },
      withCredentials: true,
    })
  })

  it('createRule envia POST com o payload', async () => {
    mocked.post.mockResolvedValue(ok({ engagementRuleId: 'rule-1' }))
    const input = {
      platform: 'instagram' as const,
      engagementAccountId: 'acc-1',
      name: 'Regra',
      triggerMode: 'ANY_COMMENT' as const,
      publicReplyTemplate: 'Oi',
      privateReplyTemplate: '',
    }
    await engagementApi.createRule(input)
    expect(mocked.post).toHaveBeenCalledWith('/engagement/rules', input)
  })

  it('updateRule remove plataforma/conta do corpo (imutáveis)', async () => {
    mocked.patch.mockResolvedValue(ok({ engagementRuleId: 'rule-1' }))
    await engagementApi.updateRule('rule-1', {
      platform: 'instagram' as const,
      engagementAccountId: 'acc-1',
      name: 'Novo nome',
    })
    expect(mocked.patch).toHaveBeenCalledWith('/engagement/rules/rule-1', {
      name: 'Novo nome',
    })
  })

  it('listEvents monta os params apenas quando informados', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await engagementApi.listEvents({ status: 'QUEUED_APPROVAL', limit: 50 })
    expect(mocked.get).toHaveBeenCalledWith('/engagement/events', {
      params: { status: 'QUEUED_APPROVAL', limit: 50 },
    })

    vi.clearAllMocks()
    mocked.get.mockResolvedValue(ok([]))
    await engagementApi.listEvents()
    expect(mocked.get).toHaveBeenCalledWith('/engagement/events', {})
  })

  it('approve/reject/archive usam os endpoints do evento e da regra', async () => {
    mocked.post.mockResolvedValue(ok({ engagementEventId: 'evt-1' }))
    mocked.delete.mockResolvedValue(ok({ engagementRuleId: 'rule-1' }))

    await engagementApi.approveEvent('evt-1')
    expect(mocked.post).toHaveBeenCalledWith('/engagement/events/evt-1/approve')

    await engagementApi.rejectEvent('evt-1', 'fora do tom')
    expect(mocked.post).toHaveBeenCalledWith('/engagement/events/evt-1/reject', {
      reason: 'fora do tom',
    })

    await engagementApi.archiveRule('rule-1')
    expect(mocked.delete).toHaveBeenCalledWith('/engagement/rules/rule-1')
  })

  it('simulateRule e summary usam os endpoints próprios', async () => {
    mocked.post.mockResolvedValue(ok({ matched: true }))
    mocked.get.mockResolvedValue(ok({ platform: 'instagram', totals: {} }))

    await engagementApi.simulateRule('rule-1', { commentText: 'quero o link' })
    expect(mocked.post).toHaveBeenCalledWith('/engagement/rules/rule-1/simulate', {
      commentText: 'quero o link',
    })

    await engagementApi.getSummary('instagram')
    expect(mocked.get).toHaveBeenCalledWith('/engagement/summary', {
      params: { platform: 'instagram' },
    })
  })
})
