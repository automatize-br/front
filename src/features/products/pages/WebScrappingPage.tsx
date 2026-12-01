import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, Globe, PackageSearch, Search } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import BulkSaveBar from '../components/BulkSaveBar.tsx'
import CategorySelect from '../components/CategorySelect.tsx'
import ProductResultCard from '../components/ProductResultCard.tsx'
import SendProductModal from '../components/SendProductModal.tsx'
import PlatformSelect from '../components/PlatformSelect.tsx'
import SendLimitBanner from '../../plans/components/SendLimitBanner.tsx'
import TrendingOffers from '../components/TrendingOffers.tsx'
import { resultKey } from '../productSaveInput.ts'
import { platformGuidanceTitle, platformState } from '../platformAvailability.ts'
import type { PlatformMode, PlatformState } from '../platformAvailability.ts'
import { RESULT_SORT_OPTIONS, sortSearchResults } from '../sortSearchResults.ts'
import { hiddenCommissionNote, splitShopeeWithoutCommission } from '../commissionFilter.ts'
import type { ResultSort } from '../sortSearchResults.ts'
import { useBulkSave } from '../useBulkSave.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace, MarketplaceCapability, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

const SHOW_CATEGORIES = true

const PAGE_SIZE = 30

export default function WebScrappingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<'search' | 'trending'>(() => (searchParams.get('tab') === 'em-alta' ? 'trending' : 'search'))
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
  const routeMarketplaces = useMemo(
    () => new Set((routes ?? []).filter((route) => route.active).map((route) => route.marketplace)),
    [routes],
  )
  // Regra ÚNICA (platformAvailability.ts) de "esta plataforma coleta aqui?".
  // O limite de disparos do plano NUNCA entra nesta conta: busca de ofertas é
  // livre — o limite só avisa sobre ENVIO.
  const stateByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, PlatformState>()
    for (const item of platforms) {
      map.set(
        item,
        platformState({
          browse: capabilityByMarketplace.get(item)?.browse,
          search: capabilityByMarketplace.get(item)?.search,
          isAdmin,
          connected: connected.has(item),
          hasRoute: routeMarketplaces.has(item),
        }),
      )
    }
    return map
  }, [platforms, capabilityByMarketplace, connected, routeMarketplaces, isAdmin])

  // Usável se a coleta acontece por ESTA tela (raspagem/rota). ADMIN pode
  // testar SEM afiliação e também plataformas "em breve" com ROTAS cadastradas.
  const enabledPlatforms = useMemo(
    () => platforms.filter((item) => stateByMarketplace.get(item)?.usable),
    [platforms, stateByMarketplace],
  )
  // NUNCA desabilitar a plataforma: o cliente pode selecionar qualquer uma e
  // recebe o caminho certo. Antes, quem não estava "pronto" (ex.: Shopee, que
  // coleta pela API oficial) via um item cinza que não abria nada — parecia
  // bloqueio por limite de plano.
  const platformOptions = useMemo(
    () =>
      platforms.map((item) => ({
        marketplace: item,
        enabled: true,
        hint: stateByMarketplace.get(item)?.hint ?? '',
      })),
    [platforms, stateByMarketplace],
  )
  const categories = useMemo(() => sources?.categories ?? [], [sources])
  const tree = useMemo(() => sources?.tree ?? [], [sources])

  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [category, setCategory] = useState('ofertas')
  const [subcategory, setSubcategory] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [sort, setSort] = useState<ResultSort>('relevance')
  const sortedResults = useMemo(() => sortSearchResults(results, sort), [results, sort])
  // Sem comissão informada o card não entra na tela (não vale gastar disparo).
  const split = useMemo(() => splitShopeeWithoutCommission(sortedResults), [sortedResults])
  const bulk = useBulkSave(split.visible)
  const hiddenNote = hiddenCommissionNote(split.hidden.length)
  const lastParams = useRef<{ q?: string; category?: string } | null>(null)
  // Trava SÍNCRONA: impede disparar duas coletas (clique duplo) antes do re-render.
  const loadingRef = useRef(false)

  const marketplace = selected ?? enabledPlatforms[0] ?? platforms[0] ?? null
  const affiliateReady = marketplace ? connected.has(marketplace) : false
  // A plataforma escolhida pode não coletar por aqui (falta afiliação/API ou
  // ainda não foi liberada). Em vez de bloquear o seletor, mostramos o caminho.
  const selectedState = marketplace ? stateByMarketplace.get(marketplace) : undefined
  const selectedMode: PlatformMode = selectedState?.mode ?? 'soon'
  // Busca por termo/categoria pela API oficial (Shopee) — coleta NESTA tela.
  const selectedApiSearch = selectedMode === 'api-search'
  // "Falta configurar" → o painel oferece o atalho de configuração.
  const selectedNeedsSetup = selectedMode === 'affiliation'
  const selectedUsable = selectedState?.usable ?? false
  const selectedSource = sources?.sources.find((source) => source.marketplace === marketplace)
  const subcategories = useMemo(() => tree.filter((node) => node.parent === category), [tree, category])
  const selectedCategoryLabel =
    tree.find((node) => node.id === category)?.label ?? categories.find((item) => item.id === category)?.label ?? ''
  const effectiveCategory = subcategory || category
  const canCollect =
    Boolean(marketplace) &&
    selectedUsable &&
    (routeMarketplaces.has(marketplace!) ||
      query.trim().length >= 2 ||
      effectiveCategory !== 'ofertas' ||
      Boolean(selectedSource?.defaultUrl))

  const collect = useMutation({
    mutationFn: (params: { marketplace: Marketplace; q?: string; category?: string; page: number }) =>
      marketplaceApi.browseOffers(params.marketplace, {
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
    const params: { q?: string; category?: string } = {}
    if (query.trim().length >= 2) params.q = query.trim()
    if (effectiveCategory) params.category = effectiveCategory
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

  function changeTab(next: string) {
    const value = next === 'trending' ? 'trending' : 'search'
    setTab(value)
    if (value === 'trending') setSearchParams({ tab: 'em-alta' })
    else setSearchParams({})
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Explorar ofertas</h1>
        <p className="mt-1 text-sm text-muted">
          Busque ofertas direto na web das plataformas (mesmo as sem API). Escolha a plataforma, a categoria ou um
          termo — as ofertas vêm com o seu link de afiliado quando configurado.
        </p>
      </div>

      <Tabs
        tabs={[
          { id: 'search', label: 'Buscar ofertas' },
          { id: 'trending', label: 'Produtos em alta' },
        ]}
        active={tab}
        onChange={changeTab}
      />

      {/* Limite de disparos: aviso INFORMATIVO — busca/salvamento nunca bloqueiam. */}
      <SendLimitBanner />

      {tab === 'trending' ? (
        <TrendingOffers />
      ) : (
        <>
          {!loadingSources && !loadingCapabilities && platforms.length === 0 ? (
            <EmptyState icon={PackageSearch} title="Nenhuma plataforma disponível" description="Tente novamente em instantes." />
          ) : null}

          <Card className="space-y-4 p-4">
            {/* Linha 1: filtros (plataforma, categoria, ordenação) · Linha 2: termo + ação */}
            <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${subcategories.length > 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
              {loadingSources || loadingCapabilities ? (
                <div className="h-11 animate-pulse rounded-lg bg-hover" />
              ) : (
                <PlatformSelect platforms={platformOptions} selected={marketplace} onSelect={selectPlatform} />
              )}
              {SHOW_CATEGORIES ? (
                <>
                  <CategorySelect
                    categories={categories}
                    tree={tree}
                    selected={category}
                    onSelect={(id) => {
                      setCategory(id)
                      setSubcategory('')
                    }}
                  />
                  {subcategories.length > 0 ? (
                    <Select
                      aria-label="Subcategoria"
                      value={subcategory}
                      onChange={setSubcategory}
                      options={[
                        { value: '', label: `Todas em ${selectedCategoryLabel}` },
                        ...subcategories.map((node) => ({ value: node.id, label: node.label })),
                      ]}
                    />
                  ) : null}
                </>
              ) : null}
              <Select aria-label="Ordenar por" value={sort} onChange={(value) => setSort(value as ResultSort)} options={RESULT_SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="min-w-0 flex-1">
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
              </div>
              <Button className="shrink-0 sm:h-11" loading={collect.isPending} disabled={!canCollect} onClick={run}>
                <Globe className="size-4" aria-hidden />
                Coletar ofertas
              </Button>
            </div>

            <p className="text-[11px] text-muted">
              {selectedApiSearch
                ? 'A coleta usa a API oficial da plataforma (App ID + Senha) e aplica o seu link de afiliado.'
                : 'Coleta best-effort: lemos a página da loja e aplicamos o seu link de afiliado (quando configurado).'}
            </p>
          </Card>

          {marketplace && selectedApiSearch ? (
            <Card className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <PackageSearch className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {platformGuidanceTitle(selectedMode, MARKETPLACE_LABELS[marketplace])}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Busque por termo ou escolha uma categoria aqui mesmo — a coleta usa a API oficial com o seu link de
                    afiliado. Para trazer <strong>todos</strong> os produtos de uma loja, cole o link dela em{' '}
                    <strong>Ofertas da Loja</strong>. Nada é bloqueado por limite de envios.
                  </p>
                </div>
              </div>
              <Link to="/destaques" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto">
                  <PackageSearch className="size-4" aria-hidden />
                  Ofertas da Loja
                </Button>
              </Link>
            </Card>
          ) : marketplace && !selectedUsable ? (
            <Card className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {platformGuidanceTitle(selectedMode, MARKETPLACE_LABELS[marketplace])}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {selectedNeedsSetup
                      ? `Conecte as credenciais da ${MARKETPLACE_LABELS[marketplace]} para coletar ofertas com o seu link.`
                      : 'A coleta desta plataforma ainda está sendo liberada. Você pode continuar usando as outras.'}
                  </p>
                </div>
              </div>
              {selectedNeedsSetup ? (
                <Link to="/settings/platforms" className="w-full sm:w-auto">
                  <Button variant="outline" className="w-full sm:w-auto">
                    Configurar afiliação
                  </Button>
                </Link>
              ) : null}
            </Card>
          ) : null}

          {marketplace && !affiliateReady && selectedUsable ? (
            <div className="flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning sm:flex-row sm:items-center sm:gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                <span>
                  Você ainda não configurou os dados de afiliado de {MARKETPLACE_LABELS[marketplace]}. As ofertas serão salvas
                  com o link original e poderão ser ajustadas depois.
                </span>
              </div>
              <Link to="/settings/platforms" className="w-full sm:w-auto">
                <Button variant="outline" size="md" className="w-full sm:w-auto">
                  Configurar afiliado
                </Button>
              </Link>
            </div>
          ) : null}

          {!selectedUsable ? null : collect.isPending && results.length === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-hover" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <Card className="p-4">
              <EmptyState
                icon={Globe}
                title="Nenhuma oferta coletada"
                description="Escolha uma plataforma, categoria ou termo e clique em 'Coletar ofertas'."
              />
            </Card>
          ) : (
            <>
              {marketplace ? (
                <p className="mb-3 text-xs text-muted">
                  <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace]}</Badge> {split.visible.length} oferta(s)
                </p>
              ) : null}
              <BulkSaveBar
                allSelected={bulk.allSelected}
                selectedCount={bulk.selectedKeys.size}
                selectableCount={bulk.selectableCount}
                saving={bulk.saving}
                onToggleAll={bulk.toggleAll}
                onSave={bulk.saveSelected}
              />
              {hiddenNote ? <p className="mb-2 text-xs text-muted">{hiddenNote}</p> : null}
              <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {split.visible.map((result, index) => (
                  <ProductResultCard
                    key={`${result.externalProductId ?? 'item'}-${index}`}
                    result={result}
                    onSend={setSendProduct}
                    selected={bulk.isSelected(result)}
                    onSelectedChange={(value) => bulk.toggle(result, value)}
                    savedProduct={bulk.savedProducts[resultKey(result)] ?? null}
                  />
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
        </>
      )}

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
