import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from 'sonner'

import { renderView, queryByTestId } from '../../../test/render.tsx'
import { engagementApi } from '../../../services/engagementApi.ts'
import EngagementPage from './EngagementPage.tsx'
import type {
  EngagementAccount,
  EngagementEvent,
  EngagementRule,
  EngagementStatus,
  EngagementSummary,
} from '../../../types/engagement.ts'

vi.mock('../../../services/engagementApi.ts', () => ({
  engagementApi: {
    getStatus: vi.fn(),
    listAccounts: vi.fn(),
    startOAuth: vi.fn(),
    mockCallback: vi.fn(),
    disconnect: vi.fn(),
    listRules: vi.fn(),
    createRule: vi.fn(),
    updateRule: vi.fn(),
    archiveRule: vi.fn(),
    simulateRule: vi.fn(),
    listEvents: vi.fn(),
    approveEvent: vi.fn(),
    rejectEvent: vi.fn(),
    getSummary: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

const status: EngagementStatus = {
  enabled: true,
  provider: 'mock',
  entitlementEnforcement: true,
  platforms: [
    {
      platform: 'instagram',
      label: 'Instagram',
      enabled: true,
      providerConfigured: true,
      capabilities: { publicReply: true, privateReply: true },
      entitlementStatus: 'ACTIVE',
      actions: ['connect', 'automate', 'approve', 'insights'],
      accounts: 1,
    },
    {
      platform: 'threads',
      label: 'Threads',
      enabled: true,
      providerConfigured: false,
      capabilities: { publicReply: true, privateReply: false },
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
    {
      platform: 'facebook',
      label: 'Facebook',
      enabled: true,
      providerConfigured: true,
      capabilities: { publicReply: true, privateReply: true },
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
    {
      platform: 'tiktok',
      label: 'TikTok',
      enabled: true,
      providerConfigured: false,
      capabilities: { publicReply: false, privateReply: false },
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
    {
      platform: 'tiktok_shop',
      label: 'TikTok Shop',
      enabled: true,
      providerConfigured: false,
      capabilities: { publicReply: false, privateReply: false },
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
  ],
}

const account: EngagementAccount = {
  engagementAccountId: 'acc-1',
  platform: 'instagram',
  provider: 'mock',
  externalAccountId: 'ext-1',
  displayName: 'Minha Loja',
  username: 'minhaloja',
  status: 'CONNECTED',
  tokenExpiresAt: null,
  lastRefreshAt: null,
  createdAt: null,
  updatedAt: null,
}

const rule: EngagementRule = {
  engagementRuleId: 'rule-1',
  platform: 'instagram',
  engagementAccountId: 'acc-1',
  externalAccountId: 'ext-1',
  name: 'Comentário com link',
  status: 'ACTIVE',
  externalPostId: null,
  triggerMode: 'KEYWORDS',
  keywords: ['link'],
  matchMode: 'CONTAINS',
  caseSensitive: false,
  publicReplyTemplate: 'Oi {username}!',
  privateReplyTemplate: 'Link no direct',
  replyMode: 'APPROVAL',
  cooldownSeconds: 86_400,
  dailyLimit: 200,
  optOutKeywords: ['parar'],
  priority: 0,
  lastTriggeredAt: null,
  createdAt: null,
  updatedAt: null,
}

const queued: EngagementEvent = {
  engagementEventId: 'evt-1',
  platform: 'instagram',
  engagementRuleId: 'rule-1',
  externalCommentId: 'comment-1',
  externalPostId: 'post-1',
  commenterUsername: 'maria',
  commentText: 'quero o link',
  status: 'QUEUED_APPROVAL',
  skipReason: null,
  matchedKeyword: 'link',
  publicReplyText: 'Oi @maria!',
  privateReplyText: 'Link no direct',
  publicReplyExternalId: null,
  privateReplyExternalId: null,
  attempts: 0,
  lastError: null,
  approvedAt: null,
  rejectedAt: null,
  rejectReason: null,
  processedAt: null,
  createdAt: null,
  updatedAt: null,
}

const summary: EngagementSummary = {
  platform: 'all',
  totals: { COMPLETED: 3, QUEUED_APPROVAL: 1 },
  last24h: { COMPLETED: 2 },
  rulesActive: 1,
  queuePending: 1,
}

async function flush(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) {
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  })
}

async function renderPage(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return renderView(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <EngagementPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(text),
  )
  if (!button) throw new Error(`Botão não encontrado: ${text}`)
  return button
}

describe('EngagementPage', () => {
  beforeEach(() => {
    vi.mocked(engagementApi.getStatus).mockResolvedValue(status)
    vi.mocked(engagementApi.listAccounts).mockResolvedValue([account])
    vi.mocked(engagementApi.listRules).mockResolvedValue([rule])
    vi.mocked(engagementApi.listEvents).mockResolvedValue([queued])
    vi.mocked(engagementApi.getSummary).mockResolvedValue(summary)
    vi.mocked(engagementApi.approveEvent).mockResolvedValue({
      ...queued,
      status: 'COMPLETED',
    })
    vi.mocked(engagementApi.rejectEvent).mockResolvedValue({
      ...queued,
      status: 'REJECTED',
    })
    vi.mocked(engagementApi.disconnect).mockResolvedValue({
      engagementAccountId: 'acc-1',
      platform: 'instagram',
      disconnected: true,
    })
  })

  afterEach(() => {
    window.location.hash = ''
    vi.clearAllMocks()
  })

  it('mostra plataformas, conta, regra e fila de aprovação', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(queryByTestId(container, 'engagement-card-instagram')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-card-threads')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-card-facebook')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-rule-row-rule-1')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-queue-item-evt-1')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-summary-queue')?.textContent).toBe('1')

    const text = container.textContent ?? ''
    expect(text).toContain('Minha Loja')
    expect(text).toContain('@minhaloja')
    expect(text).toContain('Comentário com link')
    expect(text).toContain('“quero o link”')
    expect(text).toContain('Contratar add-on')

    await unmount()
  })

  it('aprovar a fila chama a API do evento', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const button = buttonByText(container, 'Aprovar')
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await flush()

    expect(engagementApi.approveEvent).toHaveBeenCalledWith('evt-1')
    await unmount()
  })

  it('rejeitar a fila chama a API do evento', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const button = buttonByText(container, 'Rejeitar')
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await flush()

    expect(engagementApi.rejectEvent).toHaveBeenCalledWith('evt-1')
    await unmount()
  })

  it('desconectar chama a API com o id da conta de engajamento', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const button = buttonByText(container, 'Desconectar')
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await flush()

    expect(engagementApi.disconnect).toHaveBeenCalledWith('acc-1')
    await unmount()
  })

  it('não renderiza plataforma desabilitada', async () => {
    vi.mocked(engagementApi.getStatus).mockResolvedValue({
      ...status,
      platforms: status.platforms.map((platform) =>
        platform.platform === 'facebook' ? { ...platform, enabled: false } : platform,
      ),
    })

    const { container, unmount } = await renderPage()
    await flush()

    expect(queryByTestId(container, 'engagement-card-instagram')).not.toBeNull()
    expect(queryByTestId(container, 'engagement-card-facebook')).toBeNull()
    await unmount()
  })

  it('com enforcement desligado libera conectar sem entitlement', async () => {
    vi.mocked(engagementApi.getStatus).mockResolvedValue({
      ...status,
      entitlementEnforcement: false,
      platforms: status.platforms.map((platform) => ({
        ...platform,
        entitlementStatus: 'NONE',
        actions: [],
      })),
    })

    const { container, unmount } = await renderPage()
    await flush()

    const labels = [...container.querySelectorAll<HTMLButtonElement>('button')].map(
      (button) => button.textContent ?? '',
    )
    expect(labels.filter((label) => label.includes('Conectar conta')).length).toBeGreaterThan(0)
    expect(labels.some((label) => label.includes('Contratar add-on'))).toBe(false)

    await unmount()
  })

  it('lê o hash de retorno do OAuth e limpa a URL', async () => {
    window.location.hash = '#engagement_connected=1'

    const { container, unmount } = await renderPage()
    await flush()

    expect(window.location.hash).toBe('')
    expect(vi.mocked(toast.success)).toHaveBeenCalled()
    expect(queryByTestId(container, 'engagement-summary')).not.toBeNull()
    await unmount()
  })
})
