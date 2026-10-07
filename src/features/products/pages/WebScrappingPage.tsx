import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, Globe, PackageSearch, Search } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import ProductResultRow from '../components/ProductResultRow.tsx'
import SendProductModal from '../components/SendProductModal.tsx'
import MarketplaceLogo from '../components/MarketplaceLogo.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace, MarketplaceCapability, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// WebScrapping — coleta SOB DEMANDA de ofertas das plataformas que NÃO têm API
// (e também das que têm). Mostra os cards de TODAS as plataformas, filtro de
// categoria e busca; coleta a página e devolve as ofertas já com o link do
// usuário (se configurado). Sem afiliação: avisa e salva com o link original.
// ============================================================================

// Filtro de categorias: agora funciona em TODAS as plataformas (classificação
// determinística por taxonomia no servidor — não depende da categoria da loja).
const SHOW_CATEGORIES = true

// Tamanho de cada página da coleta (a lista completa vem por "Carregar mais").
const PAGE_SIZE = 30

export default function WebScrappingPage() {
  const user = useAuthenticationStore((state) => state.user)
  const isAdmin = user?.level === 'admin'
  const { data: sources, isLoading: loadingSources } = useQuery({
    queryKey: ['platforms', 'scrape-sources'],
    queryFn: marketplaceApi.scrapeSources,
  })
  const { data: capabilities, isLoading: loadingCapabilities } = useQuery({
    queryKey: ['platforms', 'capabilities'],
    queryFn: marketplaceApi.capabilities,
  })
  const { data: accounts } = useQuery({ queryKey: ['platforms', 'accounts'], queryFn: marketplaceApi.listAccounts })
  // Rotas cadastradas (admin): habilitam a plataforma para teste mesmo "em breve".
  const { data: routes } = useQuery({
    queryKey: ['admin', 'scrape-routes', 'all'],
    queryFn: () => adminApi.listScrapeRoutes(),
    enabled: isAdmin,
  })

  const capabilityByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, MarketplaceCapability>()
    for (const capability of capabilities ?? []) map.set(capability.marketplace, capability)
    return map
  }, [capabilities])
  const platforms = useMemo(() => (capabilities ?? []).map((capability) => capability.marketplace), [capabilities])
  const connected = useMemo(
    () => new Set((accounts ?? []).filter((account) => account.status === 'CONNECTED').map((account) => account.marketplace)),
    [accounts],
  )
  // Plataformas com ROTAS cadastradas (admin) — liberadas para teste.
  const routeMarketplaces = useMemo(
    () => new Set((routes ?? []).filter((route) => route.active).map((route) => route.marketplace)),
    [routes],
  )
  // Usável se o webScraping está PRONTO (`browse: 'scrape'`) E a afiliação está
  // conectada. ADMIN pode testar SEM afiliação E também plataformas "em breve" que
  // tenham ROTAS cadastradas (a coleta funciona sem credenciais).
  const enabledPlatforms = useMemo(
    () =>
      platforms.filter((item) => {
        const ready = capabilityByMarketplace.get(item)?.browse === 'scrape'
        if (isAdmin) return ready || routeMarketplaces.has(item)
        return ready && connected.has(item)
      }),
    [platforms, capabilityByMarketplace, connected, isAdmin, routeMarketplaces],
  )
  const categories = useMemo(() => sources?.categories ?? [], [sources])

  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [category, setCategory] = useState('ofertas')
  const [query, setQuery] = useState('')
  const [urlOverride, setUrlOverride] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const lastParams = useRef<{ url?: string; q?: string; category?: string } | null>(null)
  // Trava SÍNCRONA: impede disparar duas coletas (clique duplo) antes do re-render.
  const loadingRef = useRef(false)

  const marketplace = selected ?? enabledPlatforms[0] ?? null
  const affiliateReady = marketplace ? connected.has(marketplace) : false
  const selectedSource = sources?.sources.find((source) => source.marketplace === marketplace)
  // Coleta possível com: URL própria, termo de busca, categoria específica, ou a
  // categoria "Ofertas" quando a plataforma tem URL padrão.
  const canCollect =
    Boolean(marketplace) &&
    (routeMarketplaces.has(marketplace) ||
      urlOverride.trim().length > 8 ||
      query.trim().length >= 2 ||
      category !== 'ofertas' ||
      Boolean(selectedSource?.defaultUrl))

  const collect = useMutation({
    mutationFn: (params: { marketplace: Marketplace; url?: string; q?: string; category?: string; page: number }) =>
      marketplaceApi.browseOffers(params.marketplace, {
        ...(params.url ? { url: params.url } : {}),
        ...(params.q ? { q: params.q } : {}),
        ...(params.category ? { category: params.category } : {}),
        page: params.page,
        limit: PAGE_SIZE,
      }),
    onSuccess: (items, variables) => {
      if (variables.marketplace !== marketplace) return
      // Página 1 substitui; as seguintes ACUMULAM (lista completa das rotas).
      // Dedupe por id/link: o pool pode ser reembaralhado após o TTL do cache.
      setResults((previous) => {
        if (variables.page === 1) return items
        const keyOf = (item: MarketplaceProductSearchResult): string =>
          item.externalProductId ?? item.permalink ?? `${item.title ?? ''}:${item.price ?? ''}`
        const seen = new Set(previous.map(keyOf))
        const merged = [...previous]
        for (const item of items) {
          const key = keyOf(item)
          if (seen.has(key)) continue
          seen.add(key)
          merged.push(item)
        }
        return merged
      })
      setHasMore(items.length >= PAGE_SIZE)
      if (variables.page === 1 && items.length === 0) {
        toast.info('Nenhuma oferta extraída desta página agora.')
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
    onSettled: () => {
      loadingRef.current = false
    },
  })

  function selectPlatform(next: Marketplace) {
    setSelected(next)
    setResults([])
  }

  function run() {
    if (loadingRef.current || !marketplace || !canCollect) return
    const params: { url?: string; q?: string; category?: string } = {}
    if (urlOverride.trim()) params.url = urlOverride.trim()
    else {
      if (query.trim().length >= 2) params.q = query.trim()
      if (category) params.category = category
    }
    lastParams.current = params
    setResults([])
    setPage(1)
    setHasMore(false)
    loadingRef.current = true
    collect.mutate({ marketplace, page: 1, ...params })
  }

  function loadMore() {
    if (loadingRef.current || !marketplace || !lastParams.current) return
    const next = page + 1
    setPage(next)
    loadingRef.current = true
    collect.mutate({ marketplace, page: next, ...lastParams.current })
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Buscar na Web</h1>
        <p className="mt-1 text-sm text-muted">
          Busque ofertas direto na web das plataformas (mesmo as sem API). Escolha a plataforma, a categoria ou um
          termo — as ofertas vêm com o seu link de afiliado quando configurado.
        </p>
      </div>

      {/* Cards das plataformas */}
      {loadingSources || loadingCapabilities ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl bg-hover" />
          ))}
        </div>
      ) : platforms.length === 0 ? (
        <EmptyState icon={PackageSearch} title="Nenhuma plataforma disponível" description="Tente novamente em instantes." />
      ) : (
        <div role="group" aria-label="Plataformas" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {platforms.map((item) => {
            const isConnected = connected.has(item)
            const isReady = capabilityByMarketplace.get(item)?.browse === 'scrape'
            const hasRoute = routeMarketplaces.has(item)
            const enabled = isAdmin ? isReady || hasRoute : isReady && isConnected
            const hint = !enabled
              ? isReady
                ? 'Configure a afiliação'
                : 'EM BREVE'
              : isReady && isConnected
                ? 'Pronto'
                : isAdmin
                  ? hasRoute
                    ? 'Rota cadastrada'
                    : 'Pronto · sem afiliação'
                  : 'Configure a afiliação'
            return (
              <button
                key={item}
                type="button"
                aria-pressed={enabled && marketplace === item}
                disabled={!enabled}
                title={hint}
                onClick={() => {
                  if (enabled) selectPlatform(item)
                }}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors ${
                  !enabled
                    ? 'cursor-not-allowed border-line opacity-45'
                    : marketplace === item
                      ? 'border-primary bg-primary/5'
                      : 'border-line hover:bg-hover'
                }`}
              >
                <span className={`grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-hover ${enabled ? '' : 'opacity-45'}`}>
                  <MarketplaceLogo marketplace={item} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{MARKETPLACE_LABELS[item]}</span>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <span
                      className={`inline-block size-1.5 rounded-full ${enabled ? 'bg-success' : isReady ? 'bg-warning' : 'bg-muted'}`}
                      aria-hidden
                    />
                    {hint}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Filtros + busca */}
      <Card className="space-y-4 p-4">
        {SHOW_CATEGORIES ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorias">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  category === item.id ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <InputField
            aria-label="Buscar termo"
            placeholder="Ex: fone de ouvido"
            icon={<Search className="size-4" aria-hidden />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') run()
            }}
          />
          <Button loading={collect.isPending} disabled={!canCollect} onClick={run}>
            <Globe className="size-4" aria-hidden />
            Coletar ofertas
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <InputField
            aria-label="URL da página (opcional)"
            placeholder="Ou cole a URL de uma página da loja (opcional)"
            value={urlOverride}
            onChange={(event) => setUrlOverride(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') run()
            }}
          />
        </div>

        <p className="text-[11px] text-muted">
          Coleta best-effort: lemos a página e aplicamos o seu link de afiliado (quando configurado). Colar uma URL
          própria ignora a categoria/busca.
        </p>
      </Card>

      {/* Aviso de afiliação ausente */}
      {marketplace && !affiliateReady ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            Você ainda não configurou os dados de afiliado de {MARKETPLACE_LABELS[marketplace]}. As ofertas serão salvas
            com o link original e poderão ser ajustadas depois.
          </span>
          <Link to="/settings/platforms">
            <Button variant="outline" size="md">
              Configurar afiliado
            </Button>
          </Link>
        </div>
      ) : null}

      {/* Resultados */}
      <Card className="p-4">
        {collect.isPending ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-16 animate-pulse rounded-lg bg-hover" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={Globe}
            title="Nenhuma oferta coletada"
            description="Escolha uma plataforma, categoria ou termo e clique em 'Coletar ofertas'."
          />
        ) : (
          <>
            {marketplace ? (
              <p className="mb-3 text-xs text-muted">
                <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace]}</Badge> {results.length} oferta(s)
              </p>
            ) : null}
            <div role="list" aria-live="polite" className="space-y-2">
              {results.map((result, index) => (
                <ProductResultRow key={`${result.externalProductId ?? 'item'}-${index}`} result={result} onSend={setSendProduct} />
              ))}
            </div>
            {hasMore ? (
              <div className="flex justify-center pt-3">
                <Button variant="outline" loading={collect.isPending} onClick={loadMore}>
                  Carregar mais
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Card>

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
