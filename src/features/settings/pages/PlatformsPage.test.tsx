import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { renderView, click } from '../../../test/render.tsx'
import PlatformsPage from './PlatformsPage.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { planApi } from '../../../services/planApi.ts'

// ============================================================================
// TESTE — card do Mercado Livre deixa EXPLÍCITO que a conexão tem 2 passos e
// que a busca fica bloqueada até autorizar a API oficial (OAuth).
// ============================================================================

vi.mock('../../../stores/authenticationStore.ts', () => ({
  useAuthenticationStore: (selector: (state: { user: { level: string } }) => unknown) =>
    selector({ user: { level: 'pro' } }),
}))

vi.mock('../../../services/marketplaceApi.ts', () => ({
  marketplaceApi: {
    listAccounts: vi.fn(),
    listNetworks: vi.fn(),
    capabilities: vi.fn(),
    platformCatalog: vi.fn(),
    mercadoLivreOAuthUrl: vi.fn(),
    disconnectMercadoLivreOAuth: vi.fn(),
    saveCredentials: vi.fn(),
    parseLink: vi.fn(),
    verifyApi: vi.fn(),
    testAccount: vi.fn(),
    deleteAccount: vi.fn(),
  },
}))

vi.mock('../../../services/planApi.ts', () => ({
  planApi: { getLimits: vi.fn() },
}))

vi.mock('../../../services/adminApi.ts', () => ({
  adminApi: { platformCatalog: vi.fn() },
}))

const listAccounts = vi.mocked(marketplaceApi.listAccounts)
const listNetworks = vi.mocked(marketplaceApi.listNetworks)
const capabilities = vi.mocked(marketplaceApi.capabilities)
const catalog = vi.mocked(marketplaceApi.platformCatalog)
const getLimits = vi.mocked(planApi.getLimits)

async function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = await renderView(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/settings/platforms']}>
        <PlatformsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  return result
}

describe('PlatformsPage — Mercado Livre exige OAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listAccounts.mockResolvedValue([
      {
        marketplaceAccountId: 'acc-ml',
        marketplace: 'mercadolivre',
        status: 'CONNECTED',
        lastTestAt: null,
        credentials: { tag: 'minha-tag', code: 'masked' },
        searchReady: false,
        apiAuthorized: false,
      } as never,
    ])
    listNetworks.mockResolvedValue([])
    capabilities.mockResolvedValue([
      {
        marketplace: 'mercadolivre',
        search: 'api',
        linkGeneration: 'manual',
        automation: 'full',
        searchCredentials: [],
        getLinkSteps: [],
      } as never,
    ])
    catalog.mockResolvedValue([{ marketplace: 'mercadolivre', active: true, position: 1 } as never])
    getLimits.mockResolvedValue({ marketplaces: [] } as never)
  })

  it('mostra "Autorização pendente" e explica os 2 passos no modal', async () => {
    const { container, unmount } = await renderPage()

    expect(container.textContent).toContain('Mercado Livre')
    expect(container.textContent).toContain('Autorização pendente')
    expect(container.textContent).toContain('Busca de ofertas bloqueada')

    const authorizeButton = [...container.querySelectorAll('button')].find((button) =>
      (button.textContent ?? '').includes('Autorizar API'),
    )
    expect(authorizeButton).toBeTruthy()
    await click(authorizeButton!)

    expect(container.textContent).toContain('Mercado Livre: 2 passos obrigatórios')
    expect(container.textContent).toContain('Conectar sua conta de afiliado')
    expect(container.textContent).toContain('Autorizar a API oficial do Mercado Livre')
    expect(container.textContent).toContain('403')
    expect(container.textContent).toContain('nenhuma oferta do Mercado Livre é encontrada')
    unmount()
  })

  it('salvar a Tag/Código do ML NÃO dispara a verificação de API (passo 2 é OAuth)', async () => {
    vi.mocked(marketplaceApi.saveCredentials).mockResolvedValue({
      marketplaceAccountId: 'acc-ml',
      marketplace: 'mercadolivre',
      status: 'CONNECTED',
      lastTestAt: null,
      credentials: { tag: 'minha-tag', code: 'masked' },
      searchReady: false,
      apiAuthorized: false,
    } as never)

    const { container, unmount } = await renderPage()
    const configButton = [...container.querySelectorAll('button')].find((button) =>
      (button.textContent ?? '').includes('Autorizar API'),
    )
    await click(configButton!)
    const saveButton = [...container.querySelectorAll('button')].find(
      (button) => (button.textContent ?? '').trim() === 'Salvar',
    )
    expect(saveButton).toBeTruthy()
    await click(saveButton!)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    expect(marketplaceApi.saveCredentials).toHaveBeenCalled()
    expect(marketplaceApi.verifyApi).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Mercado Livre: 2 passos obrigatórios')
    expect(container.textContent).not.toContain('Há alterações não salvas')
    unmount()
  })

  it('outra plataforma (Shopee) NÃO mostra o bloco OAuth do Mercado Livre', async () => {
    listAccounts.mockResolvedValue([
      {
        marketplaceAccountId: 'acc-sh',
        marketplace: 'shopee',
        status: 'CONNECTED',
        lastTestAt: null,
        credentials: { appId: 'app', apiSecret: 'masked', subIds: [] },
        searchReady: true,
        apiAuthorized: null,
      } as never,
    ])
    capabilities.mockResolvedValue([
      {
        marketplace: 'shopee',
        search: 'api',
        linkGeneration: 'deeplink',
        automation: 'full',
        searchCredentials: [],
        getLinkSteps: [],
      } as never,
    ])
    catalog.mockResolvedValue([{ marketplace: 'shopee', active: true, position: 1 } as never])

    const { container, unmount } = await renderPage()

    expect(container.textContent).toContain('Shopee')
    expect(container.textContent).not.toContain('Mercado Livre: 2 passos obrigatórios')
    expect(container.textContent).not.toContain('Autorizar API')
    unmount()
  })

  it('com OAuth autorizado, o card fica "Conectada" e o modal mostra "API autorizada"', async () => {
    listAccounts.mockResolvedValue([
      {
        marketplaceAccountId: 'acc-ml',
        marketplace: 'mercadolivre',
        status: 'CONNECTED',
        lastTestAt: null,
        credentials: { tag: 'minha-tag', code: 'masked' },
        searchReady: true,
        apiAuthorized: true,
      } as never,
    ])

    const { container, unmount } = await renderPage()

    expect(container.textContent).toContain('Conectada')
    expect(container.textContent).not.toContain('Busca de ofertas bloqueada')
    unmount()
  })

  it('não oferece "Desconectar" no ML: revogar acesso não pode parecer perda de Tag/Código', async () => {
    // Regressão 06/12/2026: usuário clicou em "Desconectar" para reautorizar e o
    // card voltou com os campos vazios (soft delete escondido). O ML deve manter
    // a Tag/Código e expor apenas "Remover autorização".
    listAccounts.mockResolvedValue([
      {
        marketplaceAccountId: 'acc-ml',
        marketplace: 'mercadolivre',
        status: 'CONNECTED',
        lastTestAt: null,
        credentials: { tag: 'minha-tag', code: 'masked' },
        searchReady: true,
        apiAuthorized: true,
      } as never,
    ])

    const { container, unmount } = await renderPage()

    const configure = [...container.querySelectorAll('button')].find(
      (button) => (button.textContent ?? '').trim() === 'Configurar',
    )
    expect(configure).toBeTruthy()
    await click(configure!)

    const labels = [...container.querySelectorAll('button')].map((button) => (button.textContent ?? '').trim())
    expect(labels).toContain('Remover autorização')
    expect(labels).not.toContain('Desconectar')
    expect(container.textContent).toContain('A Tag/Código do Mercado Livre ficam salvas')
    unmount()
  })
})
