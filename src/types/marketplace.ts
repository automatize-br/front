// Espelha API/src/types/marketplace.ts e API/src/enums/marketplaces.ts

export const MARKETPLACES = [
  'shopee',
  'amazon',
  'mercadolivre',
  'netshoes',
  'magalu',
  'aliexpress',
  'tiktokshop',
  'shein',
  'temu',
  'casasbahia',
  'pontofrio',
  'americanas',
  'kabum',
  'centauro',
  'renner',
  'riachuelo',
  'dafiti',
  'zattini',
  'boticario',
] as const
export type Marketplace = (typeof MARKETPLACES)[number]

export const MARKETPLACE_LABELS: Record<Marketplace, string> = {
  shopee: 'Shopee',
  amazon: 'Amazon',
  mercadolivre: 'Mercado Livre',
  netshoes: 'Netshoes (Rakuten)',
  magalu: 'Magalu',
  aliexpress: 'AliExpress',
  tiktokshop: 'TikTok Shop',
  shein: 'Shein',
  temu: 'Temu',
  casasbahia: 'Casas Bahia',
  pontofrio: 'Ponto Frio',
  americanas: 'Americanas',
  kabum: 'KaBuM!',
  centauro: 'Centauro',
  renner: 'Renner',
  riachuelo: 'Riachuelo',
  dafiti: 'Dafiti',
  zattini: 'Zattini',
  boticario: 'O Boticário',
}

// Redes de afiliados (credencial compartilhada por várias lojas).
export const AFFILIATE_NETWORKS = ['awin'] as const
export type AffiliateNetwork = (typeof AFFILIATE_NETWORKS)[number]

export const NETWORK_LABELS: Record<AffiliateNetwork, string> = {
  awin: 'Awin',
}

// Lojas cuja conversão usa a credencial da REDE (deeplink da rede).
export const AWIN_MARKETPLACES: Marketplace[] = [
  'casasbahia',
  'pontofrio',
  'americanas',
  'kabum',
  'centauro',
  'renner',
  'riachuelo',
  'dafiti',
  'zattini',
  'boticario',
]

// Convenção com a API: segredos voltam mascarados; reenviar a máscara preserva
// o valor armazenado.
export const SECRET_MASK = '••••••'

export interface IShopeeCredentials {
  appId: string
  apiSecret: string
  subIds: string[]
}

export interface IAmazonCredentials {
  tag: string
  accessKey: string | null
  secretKey: string | null
}

export interface IMercadoLivreCredentials {
  tag: string
  code: string | null
}

export interface INetshoesCredentials {
  clientId: string
  clientSecret: string | null
  sid: string | null
  nominalCoupon: string | null
  blockedCoupons: string[]
}

export interface IMagaluCredentials {
  partnerStore: string
}

export interface IAliExpressCredentials {
  // Identificador ESTÁVEL do afiliado (aff_short_key).
  affShortKey: string
  // Credenciais da Affiliate Open API (busca de produtos) — opcionais.
  apiKey?: string | null
  apiSecret?: string | null
  trackingId?: string | null
}

// TikTok Shop / Shein / Temu
export interface IAffIdCredentials {
  affId: string
}

// Loja da rede Awin — guarda só o merchantId (awinmid).
export interface IAwinStoreCredentials {
  merchantId: string
}

// Rede Awin — 1 publisherId por usuário, compartilhado pelas lojas Awin.
export interface IAwinNetworkCredentials {
  publisherId: string
  clickref: string | null
}

export type MarketplaceAccountStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'EXPIRED'

export interface IMarketplaceAccountView {
  marketplaceAccountId: string
  marketplace: Marketplace
  status: MarketplaceAccountStatus
  lastTestAt: string | null
  credentials: Record<string, unknown>
}

export interface IMarketplaceNetworkView {
  networkAccountId: string
  network: AffiliateNetwork
  status: MarketplaceAccountStatus
  lastTestAt: string | null
  credentials: Record<string, unknown>
}

// Catálogo de plataformas (visibilidade + ordem) — controlado pelo admin.
export interface IPlatformCatalogEntry {
  marketplace: Marketplace
  active: boolean
  position: number
}

// Resultado normalizado de BUSCA de produtos (API oficial). Preços em centavos.
export interface MarketplaceProductSearchResult {
  marketplace: Marketplace
  externalProductId: string | null
  title: string | null
  price: number | null
  originalPrice: number | null
  currency: string | null
  image: string | null
  permalink: string | null
  affiliateUrl: string | null
  commissionRate: number | null
  // Categorias canônicas classificadas (taxonomia) — a 1ª é a principal.
  categories?: string[]
  // Ambíguo/abaixo do corte → quarentena (fora do filtro por categoria).
  categoryReview?: boolean
  // Proveniência da extração (determinística ou adjudicada pela IA).
  extractionSource?: 'deterministic' | 'ai'
  // Oferta completa, mas incerta: exige revisão antes do envio.
  needsReview?: boolean
  reviewReasons?: string[]
  aiModelVersion?: string | null
}

/** Contadores de descarte devolvidos pela coleta (estado vazio do WebScrapping). */
export interface BrowseDiscarded {
  missingTitle: number
  missingPrice: number
  missingImage: number
  invalidLink: number
  notAProduct: number
  ambiguousPrice: number
  currency: number
  irrelevant: number
}

export interface BrowseOffersResult {
  items: MarketplaceProductSearchResult[]
  discarded: BrowseDiscarded
}

export const REVIEW_REASON_LABELS: Record<string, string> = {
  low_confidence: 'baixa confiança',
  model_fallback: 'modelo indisponível',
  currency_mismatch: 'moeda diferente de BRL',
  ambiguous_price: 'preço ambíguo',
  missing_price: 'sem preço',
  missing_title: 'sem título',
  missing_image: 'sem imagem',
  invalid_model_output: 'resposta inválida do modelo',
}

/** Motivos de revisão que impedem o envio (preço/moeda não confiáveis). */
export const PRICE_REVIEW_REASONS = new Set(['currency_mismatch', 'ambiguous_price', 'missing_price'])

export const EMPTY_BROWSE_DISCARDED: BrowseDiscarded = {
  missingTitle: 0,
  missingPrice: 0,
  missingImage: 0,
  invalidLink: 0,
  notAProduct: 0,
  ambiguousPrice: 0,
  currency: 0,
  irrelevant: 0,
}

// Rótulos das categorias canônicas (taxonomia da API) — para exibir nos cards.
export const PRODUCT_CATEGORY_LABELS: Record<string, string> = {
  eletronicos: 'Eletrônicos',
  celulares: 'Celulares',
  informatica: 'Informática',
  games: 'Games',
  moda: 'Moda',
  casa: 'Casa',
  beleza: 'Beleza',
  esportes: 'Esportes',
  infantil: 'Infantil',
  automotivo: 'Automotivo',
  pets: 'Pets',
  ferramentas: 'Ferramentas',
  mercado: 'Mercado',
  livros: 'Livros',
  acessorios: 'Acessórios',
}

export type SearchSupport = 'api' | 'none'
export type LinkGeneration = 'api' | 'deeplink' | 'manual'
export type AutomationLevel = 'full' | 'partial' | 'manual'

export interface MarketplaceCapability {
  marketplace: Marketplace
  search: SearchSupport
  linkGeneration: LinkGeneration
  automation: AutomationLevel
  searchCredentials: Array<{ label: string; field: string }>
  getLinkSteps: string[]
  notes?: string[]
  // Coleta sob demanda (webScraping): 'scrape' = pronta; 'soon' = EM BREVE.
  browse?: 'scrape' | 'soon'
}

export interface IAffiliateLink {
  affiliateLinkId: string
  marketplace: Marketplace
  originalUrl: string
  affiliateUrl: string
  externalProductId: string | null
  trackingId: string | null
  createdAt: string
}

// Dados do produto obtidos na conversão (best-effort; preços em CENTAVOS).
export interface IConvertedProduct {
  title: string | null
  image: string | null
  price: number | null
  originalPrice: number | null
  currency: string | null
  /** % de comissão (ex.: 7.5). null quando a loja não informa. */
  commissionRate: number | null
}

export interface IAffiliateLinkConversion extends IAffiliateLink {
  product: IConvertedProduct | null
}

export interface IPaginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}
