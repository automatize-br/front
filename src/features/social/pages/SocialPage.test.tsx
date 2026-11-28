import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { renderView, queryByTestId } from '../../../test/render.tsx'
import { socialApi } from '../../../services/socialApi.ts'
import SocialPage from './SocialPage.tsx'
import type { SocialAccount, SocialAgencyOverview, SocialStatus } from '../../../types/social.ts'

vi.mock('../../../services/socialApi.ts', () => ({
  socialApi: {
    getStatus: vi.fn(),
    listAccounts: vi.fn(),
    startOAuth: vi.fn(),
    completeOAuth: vi.fn(),
    mockCallback: vi.fn(),
    disconnect: vi.fn(),
    getAgency: vi.fn(),
    requestAgencyLink: vi.fn(),
  },
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

const status: SocialStatus = {
  enabled: true,
  provider: 'mock',
  entitlementEnforcement: true,
  platforms: [
    {
      platform: 'instagram',
      label: 'Instagram',
      enabled: true,
      providerConfigured: true,
      entitlementStatus: 'ACTIVE',
      actions: ['connect', 'publish'],
      accounts: 1,
    },
    {
      platform: 'tiktok',
      label: 'TikTok',
      enabled: true,
      providerConfigured: true,
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
    {
      platform: 'tiktok_shop',
      label: 'TikTok Shop',
      enabled: true,
      providerConfigured: true,
      entitlementStatus: 'NONE',
      actions: [],
      accounts: 0,
    },
    {
      platform: 'facebook',
      label: 'Facebook',
      enabled: true,
      providerConfigured: true,
      entitlementStatus: 'ACTIVE',
      actions: ['connect'],
      accounts: 0,
    },
  ],
  agency: {
    enabled: true,
    feePercent: 10,
    platforms: [
      { platform: 'tiktok', label: 'TikTok', enabled: true },
      { platform: 'tiktok_shop', label: 'TikTok Shop', enabled: true },
      { platform: 'facebook', label: 'Facebook', enabled: true },
    ],
  },
}

const account: SocialAccount = {
  socialAccountId: 'acc-1',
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

const agencyOverview: SocialAgencyOverview = {
  enabled: true,
  feePercent: 10,
  termsUrl: 'https://example.com/termos',
  contractVersion: 'test-v1',
  platforms: [
    { platform: 'tiktok', label: 'TikTok', enabled: true },
    { platform: 'tiktok_shop', label: 'TikTok Shop', enabled: true },
    { platform: 'facebook', label: 'Facebook', enabled: true },
  ],
  links: [],
  earnings: {
    total: { grossCommissionCents: 0, agencyFeeCents: 0, creatorNetCents: 0, count: 0 },
    byPlatform: [],
  },
}

async function flush(): Promise<void> {
  // As queries são encadeadas (status → agência → contas). Alguns macrotasks
  // extras evitam flakiness quando a suíte roda em paralelo.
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
        <SocialPage />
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

describe('SocialPage', () => {
  beforeEach(() => {
    vi.mocked(socialApi.getStatus).mockResolvedValue(status)
    vi.mocked(socialApi.listAccounts).mockResolvedValue([account])
    vi.mocked(socialApi.getAgency).mockResolvedValue(agencyOverview)
    vi.mocked(socialApi.completeOAuth).mockResolvedValue(account)
    vi.mocked(socialApi.disconnect).mockResolvedValue({
      socialAccountId: 'acc-1',
      platform: 'instagram',
      disconnected: true,
    })
  })

  afterEach(() => {
    window.location.hash = ''
    vi.clearAllMocks()
  })

  it('mostra as quatro plataformas com status e conta conectada', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    expect(queryByTestId(container, 'social-card-instagram')).not.toBeNull()
    expect(queryByTestId(container, 'social-card-tiktok')).not.toBeNull()
    expect(queryByTestId(container, 'social-card-tiktok_shop')).not.toBeNull()
    expect(queryByTestId(container, 'social-card-facebook')).not.toBeNull()

    const text = container.textContent ?? ''
    expect(text).toContain('Minha Loja')
    expect(text).toContain('@minhaloja')
    expect(text).toContain('Conectar conta')
    expect(text).toContain('Contratar add-on')
    expect(text).toContain('Programa de Agência')
    expect(text).toContain('Solicitar vínculo')

    await unmount()
  })

  it('com enforcement desligado libera conectar sem entitlement (dev/staging)', async () => {
    vi.mocked(socialApi.getStatus).mockResolvedValue({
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

    const buttons = [...container.querySelectorAll<HTMLButtonElement>('button')].map(
      (button) => button.textContent ?? '',
    )
    expect(buttons.filter((label) => label.includes('Conectar conta')).length).toBe(4)
    expect(buttons.some((label) => label.includes('Contratar add-on'))).toBe(false)

    await unmount()
  })

  it('mostra vínculo ativo e o resumo de comissões da agência', async () => {
    vi.mocked(socialApi.getAgency).mockResolvedValue({
      ...agencyOverview,
      links: [
        {
          agencyLinkId: 'link-1',
          platform: 'tiktok',
          handle: 'minhaloja',
          feePercent: 10,
          status: 'ACTIVE',
          contractVersion: 'test-v1',
          contractAcceptedAt: new Date().toISOString(),
          termsUrl: 'https://example.com/termos',
          approvedAt: new Date().toISOString(),
          rejectedReason: null,
          createdAt: null,
          updatedAt: null,
        },
      ],
      earnings: {
        total: {
          grossCommissionCents: 10_000,
          agencyFeeCents: 1_000,
          creatorNetCents: 9_000,
          count: 1,
        },
        byPlatform: [],
      },
    })

    const { container, unmount } = await renderPage()
    await flush()

    const text = (container.textContent ?? '').replace(/\u00a0/g, ' ')
    expect(text).toContain('Vinculada')
    expect(text).toContain('@minhaloja')
    expect(text).toContain('R$ 100,00')
    expect(text).toContain('R$ 10,00')

    await unmount()
  })

  it('desconectar chama a API com o id da conta', async () => {
    const { container, unmount } = await renderPage()
    await flush()

    const button = buttonByText(container, 'Desconectar')
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await flush()

    expect(socialApi.disconnect).toHaveBeenCalledWith('acc-1')
    await unmount()
  })

  it('não renderiza plataforma desabilitada', async () => {
    vi.mocked(socialApi.getStatus).mockResolvedValue({
      ...status,
      platforms: status.platforms.map((platform) =>
        platform.platform === 'facebook' ? { ...platform, enabled: false } : platform,
      ),
    })

    const { container, unmount } = await renderPage()
    await flush()

    expect(queryByTestId(container, 'social-card-instagram')).not.toBeNull()
    expect(queryByTestId(container, 'social-card-facebook')).toBeNull()
    await unmount()
  })

  it('lê o ticket do hash, conclui o OAuth e limpa o hash', async () => {
    window.location.hash = '#social_ticket=ticket-1'

    const { container, unmount } = await renderPage()
    await flush()

    expect(socialApi.completeOAuth).toHaveBeenCalledWith('ticket-1')
    expect(window.location.hash).toBe('')
    expect(container.textContent).toContain('Redes Sociais')
    await unmount()
  })
})
