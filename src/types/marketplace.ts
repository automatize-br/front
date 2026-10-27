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

export interface CategoryTreeNode {
  id: string
  label: string
  parent: string | null
}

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
  /** Estado do pool informado pelo header `X-System-Status` (quando presente). */
  systemStatus?: 'ok' | 'degraded' | 'unavailable'
  /** Resultado da extração remota (quality/reason/rejected) quando aplicável. */
  extraction?: {
    reason?: string
    quality?: string
    rejected?: number
  }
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
  // Revalidação central do pool.
  extractor_needs_review: 'extrator pediu revisão',
  evidence_title_mismatch: 'título não confere com a página',
  evidence_price_mismatch: 'preço não confere com a página',
  price_not_in_candidates: 'preço fora dos candidatos',
  external_id_mismatch: 'ID do produto não confere com o link',
  original_price_invalid: 'preço original inconsistente',
  not_a_product: 'não é produto',
}

/** Motivos de revisão que impedem o envio (preço/moeda não confiáveis). */
export const PRICE_REVIEW_REASONS = new Set([
  'currency_mismatch',
  'ambiguous_price',
  'missing_price',
  'evidence_price_mismatch',
  'price_not_in_candidates',
])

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
  eletrodomesticos: 'Eletrodomésticos',
  saude: 'Saúde e Suplementos',
  bebes: 'Mãe e Bebê',
  papelaria: 'Papelaria',
  fones: 'Fones de ouvido',
  'caixas-de-som': 'Caixas de som',
  tvs: 'TVs e projetores',
  'cameras-drones': 'Câmeras e drones',
  tablets: 'Tablets e e-readers',
  iphone: 'iPhone',
  'samsung-galaxy': 'Samsung Galaxy',
  xiaomi: 'Xiaomi',
  motorola: 'Motorola',
  notebooks: 'Notebooks',
  monitores: 'Monitores',
  perifericos: 'Teclados e mouses',
  armazenamento: 'SSD, HD e pendrive',
  impressoras: 'Impressoras',
  redes: 'Roteadores e redes',
  consoles: 'Consoles',
  controles: 'Controles e acessórios gamer',
  jogos: 'Jogos',
  'roupas-femininas': 'Roupas femininas',
  'roupas-masculinas': 'Roupas masculinas',
  calcados: 'Calçados',
  'bolsas-mochilas': 'Bolsas e mochilas',
  'moda-intima': 'Moda íntima',
  relogios: 'Relógios',
  oculos: 'Óculos',
  cozinha: 'Cozinha',
  'cama-mesa-banho': 'Cama, mesa e banho',
  decoracao: 'Decoração',
  moveis: 'Móveis',
  organizacao: 'Organização',
  'air-fryers': 'Air fryers',
  cafeteiras: 'Cafeteiras',
  aspiradores: 'Aspiradores',
  ventilacao: 'Ventiladores e climatizadores',
  'preparo-alimentos': 'Liquidificadores e batedeiras',
  perfumes: 'Perfumes',
  maquiagem: 'Maquiagem',
  skincare: 'Cuidados com a pele',
  cabelos: 'Cabelos',
  barbear: 'Barbear',
  'whey-proteinas': 'Whey e proteínas',
  creatina: 'Creatina',
  vitaminas: 'Vitaminas',
  'pre-treino': 'Pré-treino e termogênicos',
  academia: 'Academia e fitness',
  ciclismo: 'Ciclismo',
  futebol: 'Futebol',
  'patins-skate': 'Skate, patins e patinetes',
  brinquedos: 'Brinquedos',
  'controle-remoto': 'Carrinhos de controle remoto',
  fantasias: 'Fantasias',
  fraldas: 'Fraldas e higiene',
  'carrinhos-bebe': 'Carrinhos e cadeirinhas',
  'alimentacao-bebe': 'Alimentação do bebê',
  'som-multimidia': 'Som e multimídia',
  'manutencao-auto': 'Pneus e manutenção',
  'acessorios-carro': 'Acessórios para carro',
  motos: 'Motos',
  'racao-petiscos': 'Ração e petiscos',
  'acessorios-pet': 'Acessórios pet',
  'higiene-pet': 'Higiene pet',
  'ferramentas-eletricas': 'Ferramentas elétricas',
  'ferramentas-manuais': 'Ferramentas manuais',
  'iluminacao-eletrica': 'Iluminação e elétrica',
  bebidas: 'Bebidas',
  alimentos: 'Alimentos e despensa',
  limpeza: 'Limpeza',
  'carregadores-cabos': 'Carregadores e cabos',
  'capas-peliculas': 'Capas e películas',
  suportes: 'Suportes',
  'material-escolar': 'Material escolar',
  escritorio: 'Escritório',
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
  /** Nosso link curto (`/s/...`) em volta da URL de afiliado (quando gerado). */
  shortUrl?: string | null
}

export interface IPaginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}
