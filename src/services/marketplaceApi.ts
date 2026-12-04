import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type {
  AffiliateNetwork,
  CategoryTreeNode,
  IAffiliateLink,
  IAffiliateLinkConversion,
  IMarketplaceAccountView,
  IMarketplaceApiVerification,
  IMarketplaceNetworkView,
  IMarketplaceOAuthAuthorization,
  IMarketplaceOAuthStatus,
  IPaginated,
  IPlatformCatalogEntry,
  Marketplace,
  MarketplaceCapability,
  MarketplaceProductSearchResult,
} from '../types/marketplace.ts'

export type TrendingSort = 'default' | 'commission' | 'price_asc' | 'price_desc'

export const marketplaceApi = {
  // Catálogo de plataformas (só as ATIVAS, na ordem definida pelo admin).
  async platformCatalog(): Promise<IPlatformCatalogEntry[]> {
    const response = await apiClient.get<ApiSuccess<{ platforms: IPlatformCatalogEntry[] }>>('/platforms/catalog')
    return response.data.data.platforms
  },

  async listAccounts(): Promise<IMarketplaceAccountView[]> {
    const response = await apiClient.get<ApiSuccess<IMarketplaceAccountView[]>>('/platforms')
    return response.data.data
  },

  // Segredos mascarados (SECRET_MASK) são preservados no servidor
  async saveCredentials(marketplace: Marketplace, credentials: Record<string, unknown>): Promise<IMarketplaceAccountView> {
    const response = await apiClient.put<ApiSuccess<IMarketplaceAccountView>>(`/platforms/${marketplace}`, credentials)
    return response.data.data
  },

  // Onboarding: extrai credenciais de afiliado de um link de produto do usuário
  async parseLink(marketplace: Marketplace, link: string): Promise<Record<string, unknown>> {
    const response = await apiClient.post<ApiSuccess<{ credentials: Record<string, unknown> }>>(
      `/platforms/${marketplace}/parse-link`,
      { link },
    )
    return response.data.data.credentials
  },

  async testAccount(marketplace: Marketplace): Promise<IMarketplaceAccountView> {
    const response = await apiClient.post<ApiSuccess<IMarketplaceAccountView>>(`/platforms/${marketplace}/test`)
    return response.data.data
  },

  // Wizard "Conectar via API": teste REAL (busca) das credenciais de API.
  // Enviar `credentials` valida ANTES de salvar; sem elas usa as salvas.
  async verifyApi(
    marketplace: Marketplace,
    credentials?: Record<string, unknown>,
  ): Promise<IMarketplaceApiVerification> {
    const response = await apiClient.post<ApiSuccess<IMarketplaceApiVerification>>(
      `/platforms/${marketplace}/verify-api`,
      credentials ?? {},
      { timeout: 60_000 }, // a busca real pode levar alguns segundos
    )
    return response.data.data
  },

  // OAuth de USUÁRIO (Mercado Livre): o front captura o `code` e envia para a API.
  async mercadoLivreOAuthUrl(): Promise<IMarketplaceOAuthAuthorization> {
    const response = await apiClient.get<ApiSuccess<IMarketplaceOAuthAuthorization>>(
      '/platforms/mercadolivre/oauth/authorization-url',
    )
    return response.data.data
  },

  async mercadoLivreOAuthStatus(): Promise<IMarketplaceOAuthStatus> {
    const response = await apiClient.get<ApiSuccess<IMarketplaceOAuthStatus>>('/platforms/mercadolivre/oauth')
    return response.data.data
  },

  async connectMercadoLivreOAuth(code: string, state: string): Promise<IMarketplaceOAuthStatus> {
    const response = await apiClient.post<ApiSuccess<IMarketplaceOAuthStatus>>('/platforms/mercadolivre/oauth', {
      code,
      state,
    })
    return response.data.data
  },

  async disconnectMercadoLivreOAuth(): Promise<{ authorized: boolean }> {
    const response = await apiClient.delete<ApiSuccess<{ authorized: boolean }>>('/platforms/mercadolivre/oauth')
    return response.data.data
  },

  async deleteAccount(marketplace: Marketplace): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/platforms/${marketplace}`)
    return response.data.data
  },

  // Redes de afiliados (ex.: Awin) — 1 credencial por rede, herdada pelas lojas.
  async listNetworks(): Promise<IMarketplaceNetworkView[]> {
    const response = await apiClient.get<ApiSuccess<IMarketplaceNetworkView[]>>('/platforms/networks')
    return response.data.data
  },

  async saveNetwork(network: AffiliateNetwork, credentials: Record<string, unknown>): Promise<IMarketplaceNetworkView> {
    const response = await apiClient.put<ApiSuccess<IMarketplaceNetworkView>>(`/platforms/networks/${network}`, credentials)
    return response.data.data
  },

  async deleteNetwork(network: AffiliateNetwork): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiSuccess<{ message: string }>>(`/platforms/networks/${network}`)
    return response.data.data
  },

  // Capacidades por plataforma (busca/link/credenciais) — alimenta o modal de ajuda.
  async capabilities(): Promise<MarketplaceCapability[]> {
    const response = await apiClient.get<ApiSuccess<MarketplaceCapability[]>>('/platforms/capabilities')
    return response.data.data
  },

  // Busca de produtos via API oficial do programa de afiliados.
  async searchProducts(
    marketplace: Marketplace,
    query: string,
    page = 1,
    limit = 20,
  ): Promise<MarketplaceProductSearchResult[]> {
    const response = await apiClient.get<ApiSuccess<{ items: MarketplaceProductSearchResult[] }>>(
      `/platforms/${marketplace}/search`,
      // API oficial pode demorar em prod → timeout maior que o padrão.
      { params: { q: query, page, limit }, timeout: 30_000 },
    )
    return response.data.data.items
  },

  async trendingOffers(
    marketplace: Marketplace,
    params: { page?: number; limit?: number; sort?: TrendingSort },
  ): Promise<MarketplaceProductSearchResult[]> {
    const response = await apiClient.get<ApiSuccess<{ items: MarketplaceProductSearchResult[] }>>(
      `/platforms/${marketplace}/trending`,
      { params: { ...params, limit: params.limit ?? 30 }, timeout: 30_000 },
    )
    return response.data.data.items
  },

  // Coleta SOB DEMANDA de ofertas de uma PÁGINA da plataforma (sem API oficial).
  // Aceita `url` própria OU `category`/`q` (o servidor monta a URL da plataforma).
  // Best-effort: devolve cada oferta com o link de afiliado do usuário (se houver).
  async browseOffers(
    marketplace: Marketplace,
    params: { url?: string; q?: string; category?: string; page?: number; limit?: number; section?: 'lightning' },
  ): Promise<MarketplaceProductSearchResult[]> {
    const response = await apiClient.get<ApiSuccess<{ items: MarketplaceProductSearchResult[] }>>(
      `/platforms/${marketplace}/offers`,
      // A coleta pode usar o navegador (páginas só-JS) e a máquina pode ser fraca
      // → timeout generoso (fetch + render + rolagens).
      { params: { ...params, limit: params.limit ?? 24 }, timeout: 90_000 },
    )
    return response.data.data.items
  },

  // Fontes/categorias do WebScrapping (categorias curadas + suporte a busca).
  async scrapeSources(): Promise<{
    categories: Array<{ id: string; label: string; slug: string }>
    sources: Array<{ marketplace: Marketplace; hasSearch: boolean; defaultUrl: string | null }>
    tree?: CategoryTreeNode[]
  }> {
    const response = await apiClient.get<
      ApiSuccess<{
        categories: Array<{ id: string; label: string; slug: string }>
        sources: Array<{ marketplace: Marketplace; hasSearch: boolean; defaultUrl: string | null }>
        tree?: CategoryTreeNode[]
      }>
    >('/platforms/scrape-sources')
    return response.data.data
  },
}

// Texto colado do WhatsApp pode vir com quebras de linha/espaços do "wrap"
// visual. URL não tem espaço cru → normaliza antes de mandar para a API.
const normalizePastedUrl = (url: string): string => url.replace(/\s+/g, '')

export const linkConversionApi = {
  async convert(url: string): Promise<IAffiliateLinkConversion> {
    const response = await apiClient.post<ApiSuccess<IAffiliateLinkConversion>>('/link-conversion', {
      url: normalizePastedUrl(url),
    })
    return response.data.data
  },

  // Gera o link curto de afiliado (usa as credenciais da loja).
  async shorten(url: string): Promise<{ shortUrl: string; marketplace: Marketplace }> {
    const response = await apiClient.post<ApiSuccess<{ shortUrl: string; marketplace: Marketplace }>>(
      '/link-conversion/shorten',
      { url: normalizePastedUrl(url) },
    )
    return response.data.data
  },

  async history(page = 1, limit = 10): Promise<IPaginated<IAffiliateLink>> {
    const response = await apiClient.get<ApiSuccess<IPaginated<IAffiliateLink>>>('/link-conversion/history', {
      params: { page, limit },
    })
    return response.data.data
  },
}
