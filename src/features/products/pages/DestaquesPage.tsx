import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Globe, PackageSearch, Search, Zap } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import BulkSaveBar from '../components/BulkSaveBar.tsx'
import PlatformSelect from '../components/PlatformSelect.tsx'
import ProductResultCard from '../components/ProductResultCard.tsx'
import SendProductModal from '../components/SendProductModal.tsx'
import { resultKey } from '../productSaveInput.ts'
import { RESULT_SORT_OPTIONS, sortSearchResults } from '../sortSearchResults.ts'
import { hiddenCommissionNote, splitShopeeWithoutCommission } from '../commissionFilter.ts'
import type { ResultSort } from '../sortSearchResults.ts'
import { useBulkSave } from '../useBulkSave.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

const BROWSE_PAGE_SIZE = 24

export default function DestaquesPage() {
  const { data: capabilities, isLoading, isError: capabilitiesError } = useQuery({
    queryKey: ['platforms', 'capabilities'],
    queryFn: marketplaceApi.capabilities,
  })

  const { data: accounts } = useQuery({ queryKey: ['platforms', 'accounts'], queryFn: marketplaceApi.listAccounts })
  const connected = useMemo(
    () => new Set((accounts ?? []).filter((account) => account.status === 'CONNECTED').map((account) => account.marketplace)),
    [accounts],
  )

  const searchable = useMemo(
    () => (capabilities ?? []).filter((capability) => capability.search === 'api').map((capability) => capability.marketplace),
    [capabilities],
  )
  const browseable = useMemo(
    () =>
      (capabilities ?? [])
        .filter((capability) => (capability.browse ?? 'scrape') === 'scrape' && connected.has(capability.marketplace))
        .map((capability) => capability.marketplace),
    [capabilities, connected],
  )
  // Plataformas que coletam a URL pela API OFICIAL (hoje só a Shopee, via shopId).
  // Antes elas ficavam de fora porque o scraping da Shopee só devolve "Login
  // Necessário"; com a API a coleta por URL funciona sem tocar na página.
  // Sem filtro de conexão: a plataforma aparece e, se faltar credencial, o erro
  // do backend já orienta como conectar.
  const browseApi = useMemo(
    () =>
      (capabilities ?? [])
        .filter((capability) => capability.browse === 'api')
        .map((capability) => capability.marketplace),
    [capabilities],
  )

  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  const [browseUrl, setBrowseUrl] = useState<string | null>(null)
  const [browseResults, setBrowseResults] = useState<MarketplaceProductSearchResult[]>([])
  const [browsePage, setBrowsePage] = useState(1)
  const [browseHasMore, setBrowseHasMore] = useState(false)
  const [browseSection, setBrowseSection] = useState<'all' | 'lightning'>('all')
  const [sort, setSort] = useState<ResultSort>('relevance')

  const platforms = useMemo(
    () => [...searchable, ...browseable.filter((item) => !searchable.includes(item)), ...browseApi.filter((item) => !searchable.includes(item))],
    [searchable, browseable, browseApi],
  )
  const platformOptions = useMemo(
    () =>
      platforms.map((item) => ({
        marketplace: item,
        enabled: true,
        hint: browseApi.includes(item) ? 'Coleta por URL (API)' : searchable.includes(item) ? 'Busca por termo' : 'Coleta por URL',
      })),
    [platforms, searchable, browseApi],
  )
  const marketplace = selected ?? platforms[0] ?? null
  // Quem coleta por API não tem busca por termo aqui → modo URL.
  const isBrowse = marketplace !== null && (!searchable.includes(marketplace) || browseApi.includes(marketplace))
  const effectiveBrowseUrl = browseUrl ?? ''
  const sortedResults = useMemo(() => sortSearchResults(results, sort), [results, sort])
  const sortedBrowseResults = useMemo(() => sortSearchResults(browseResults, sort), [browseResults, sort])
  // Sem comissão informada o card não entra na tela (não vale gastar disparo).
  // Plataforma que nunca informa comissão mantém tudo (ver commissionFilter).
  const searchSplit = useMemo(() => splitShopeeWithoutCommission(sortedResults), [sortedResults])
  const browseSplit = useMemo(() => splitShopeeWithoutCommission(sortedBrowseResults), [sortedBrowseResults])
  const searchBulk = useBulkSave(searchSplit.visible)
  const browseBulk = useBulkSave(browseSplit.visible)
  const searchNote = hiddenCommissionNote(searchSplit.hidden.length)
  const browseNote = hiddenCommissionNote(browseSplit.hidden.length)

  const search = useMutation({
    mutationFn: ({ marketplace: target, term }: { marketplace: Marketplace; term: string }) =>
      marketplaceApi.searchProducts(target, term, 1, 20),
    onSuccess: (items, variables) => {
      if (variables.marketplace !== marketplace) return
      setResults(items)
      if (items.length === 0) toast.info('Nenhum produto encontrado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const browse = useMutation({
    mutationFn: ({ marketplace: target, url, page, section }: { marketplace: Marketplace; url: string; page: number; section?: 'lightning' }) =>
      marketplaceApi.browseOffers(target, { url, page, limit: BROWSE_PAGE_SIZE, ...(section ? { section } : {}) }),
    onSuccess: (items, variables) => {
      if (variables.marketplace !== marketplace) return
      setBrowseResults((previous) => {
        if (variables.page === 1) return items
        const seen = new Set(previous.map(resultKey))
        const merged = [...previous]
        for (const item of items) {
          const key = resultKey(item)
          if (seen.has(key)) continue
          seen.add(key)
          merged.push(item)
        }
        return merged
      })
      setBrowseHasMore(items.length >= BROWSE_PAGE_SIZE)
      if (variables.page === 1 && items.length === 0) {
        toast.info(
          variables.section === 'lightning'
            ? 'Essa loja não tem ofertas relâmpago agora.'
            : 'Nenhuma oferta extraída desta página agora.',
        )
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function runSearch() {
    if (search.isPending || !marketplace) return
    const value = query.trim()
    if (value.length < 2) return
    setResults([])
    search.mutate({ marketplace, term: value })
  }

  function changeMarketplace(next: Marketplace) {
    setSelected(next)
    setResults([])
    setBrowseResults([])
    setBrowseUrl(null)
    setBrowsePage(1)
    setBrowseHasMore(false)
    setBrowseSection('all')
  }

  function runBrowse() {
    if (browse.isPending || !marketplace) return
    const url = effectiveBrowseUrl.trim()
    if (url.length < 8) return
    setBrowseResults([])
    setBrowsePage(1)
    setBrowseHasMore(false)
    browse.mutate({ marketplace, url, page: 1, ...(browseSection === 'lightning' ? { section: 'lightning' } : {}) })
  }

  function changeBrowseSection(next: 'all' | 'lightning') {
    setBrowseSection(next)
    setBrowseResults([])
    setBrowsePage(1)
    setBrowseHasMore(false)
    const url = effectiveBrowseUrl.trim()
    if (!marketplace || url.length < 8) return
    browse.mutate({ marketplace, url, page: 1, ...(next === 'lightning' ? { section: 'lightning' } : {}) })
  }

  function loadBrowseMore() {
    if (browse.isPending || !marketplace) return
    const url = effectiveBrowseUrl.trim()
    if (url.length < 8) return
    const next = browsePage + 1
    setBrowsePage(next)
    browse.mutate({ marketplace, url, page: next, ...(browseSection === 'lightning' ? { section: 'lightning' } : {}) })
  }

  const nothing = platforms.length === 0
  const platformPicker = (
    <PlatformSelect platforms={platformOptions} selected={marketplace} onSelect={changeMarketplace} className="lg:w-56" />
  )
  const sortPicker = (
    <Select aria-label="Ordenar por" value={sort} onChange={(value) => setSort(value as ResultSort)} options={RESULT_SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} />
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Ofertas da Loja</h1>
        <p className="mt-1 text-sm text-muted">
          Cole o link de uma loja do Mercado Livre, Amazon, AliExpress ou Shopee e veja os produtos dela.
        </p>
      </div>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-hover" />
      ) : capabilitiesError ? (
        <EmptyState
          icon={PackageSearch}
          title="Não foi possível carregar as plataformas"
          description="Tente novamente em instantes."
        />
      ) : nothing ? (
        <EmptyState
          icon={PackageSearch}
          title="Nenhuma plataforma disponível"
          description="Conecte uma plataforma em Plataformas para ver os anúncios aqui."
        />
      ) : (
        <>
          <Card className="space-y-4 p-4">
            {isBrowse ? (
              <>
                <div className="flex flex-col gap-2 lg:flex-row">
                  <div className="lg:shrink-0">{platformPicker}</div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
                    <div className="min-w-0 flex-1">
                      <InputField
                        aria-label="URL da página de ofertas"
                        placeholder={
                          browseApi.includes(marketplace as Marketplace)
                            ? 'Ex: https://shopee.com.br/shop/123456789'
                            : 'Cole aqui o link da loja'
                        }
                        icon={<Globe className="size-4" aria-hidden />}
                        value={effectiveBrowseUrl}
                        onChange={(event) => setBrowseUrl(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') runBrowse()
                        }}
                      />
                    </div>
                    <div className="sm:w-52 sm:shrink-0">{sortPicker}</div>
                    <Button className="shrink-0 sm:h-11" loading={browse.isPending} disabled={effectiveBrowseUrl.trim().length < 8} onClick={runBrowse}>
                      <Globe className="size-4" aria-hidden />
                      Coletar ofertas
                    </Button>
                  </div>
                </div>

                {marketplace === 'mercadolivre' ? (
                  <div className="flex w-full rounded-lg border border-line p-0.5 text-xs font-semibold sm:w-fit">
                    <button
                      type="button"
                      className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 sm:flex-none ${browseSection === 'all' ? 'bg-primary text-white' : 'text-muted'}`}
                      onClick={() => changeBrowseSection('all')}
                    >
                      Todos os produtos
                    </button>
                    <button
                      type="button"
                      className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 sm:flex-none ${browseSection === 'lightning' ? 'bg-primary text-white' : 'text-muted'}`}
                      onClick={() => changeBrowseSection('lightning')}
                    >
                      <Zap className="size-3.5" aria-hidden />
                      Ofertas relâmpago
                    </button>
                  </div>
                ) : null}

                <p className="text-[11px] text-muted">
                  {browseApi.includes(marketplace as Marketplace) ? (
                    <>
                      Coleta pela <strong>API oficial</strong> da plataforma: cada oferta já volta com o{' '}
                      <strong>seu link de afiliado</strong>. Na Shopee, use o link da loja (ex.:{' '}
                      <code className="text-[11px]">shopee.com.br/shop/123456789</code> ou{' '}
                      <code className="text-[11px]">shopee.com.br/nome-da-loja</code>).
                    </>
                  ) : (
                    <>
                      Coleta sob demanda: lemos a página informada e geramos o <strong>seu link de afiliado</strong> em
                      cada oferta. É best-effort — depende do layout e de bloqueio da plataforma (pode não retornar
                      nada).
                    </>
                  )}
                </p>

                {browseResults.length > 0 ? (
                  <p className="text-xs text-muted">
                    <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace as Marketplace]}</Badge> {browseResults.length} oferta(s)
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex flex-col gap-2 lg:flex-row">
                  <div className="lg:shrink-0">{platformPicker}</div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
                    <div className="min-w-0 flex-1">
                      <InputField
                        aria-label="Buscar anúncios"
                        placeholder="Ex: fone de ouvido"
                        icon={<Search className="size-4" aria-hidden />}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') runSearch()
                        }}
                      />
                    </div>
                    <div className="sm:w-52 sm:shrink-0">{sortPicker}</div>
                    <Button className="shrink-0 sm:h-11" loading={search.isPending} disabled={!marketplace || query.trim().length < 2} onClick={() => runSearch()}>
                      <Search className="size-4" aria-hidden />
                      Buscar
                    </Button>
                  </div>
                </div>

                {results.length > 0 ? (
                  <p className="text-xs text-muted">
                    <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace as Marketplace]}</Badge> {results.length} anúncio(s)
                  </p>
                ) : null}
              </>
            )}
          </Card>

          {isBrowse ? (
            browse.isPending && browseResults.length === 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-hover" />
                ))}
              </div>
            ) : browseResults.length === 0 ? (
              <Card className="p-4">
                <EmptyState
                  icon={Globe}
                  title="Cole o link da loja"
                  description="Ex.: a página da loja no Mercado Livre. Tentamos extrair os anúncios e aplicar o seu link."
                />
              </Card>
            ) : (
              <>
                <BulkSaveBar
                  allSelected={browseBulk.allSelected}
                  selectedCount={browseBulk.selectedKeys.size}
                  selectableCount={browseBulk.selectableCount}
                  saving={browseBulk.saving}
                  onToggleAll={browseBulk.toggleAll}
                  onSave={browseBulk.saveSelected}
                />
                {browseNote ? <p className="text-xs text-muted">{browseNote}</p> : null}
                <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {browseSplit.visible.map((result, index) => (
                    <ProductResultCard
                      key={`${result.externalProductId ?? 'item'}-${index}`}
                      result={result}
                      onSend={setSendProduct}
                      selected={browseBulk.isSelected(result)}
                      onSelectedChange={(value) => browseBulk.toggle(result, value)}
                      savedProduct={browseBulk.savedProducts[resultKey(result)] ?? null}
                    />
                  ))}
                </div>
                {browseHasMore && browseSection === 'all' ? (
                  <div className="flex justify-center pt-3">
                    <Button variant="outline" loading={browse.isPending} onClick={loadBrowseMore}>
                      Carregar mais
                    </Button>
                  </div>
                ) : null}
              </>
            )
          ) : search.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-hover" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <Card className="p-4">
              <EmptyState
                icon={PackageSearch}
                title="Busque um produto"
                description="Digite um termo para ver anúncios desta plataforma."
              />
            </Card>
          ) : (
            <>
              <BulkSaveBar
                allSelected={searchBulk.allSelected}
                selectedCount={searchBulk.selectedKeys.size}
                selectableCount={searchBulk.selectableCount}
                saving={searchBulk.saving}
                onToggleAll={searchBulk.toggleAll}
                onSave={searchBulk.saveSelected}
              />
              {searchNote ? <p className="text-xs text-muted">{searchNote}</p> : null}
              <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {searchSplit.visible.map((result, index) => (
                  <ProductResultCard
                    key={`${result.externalProductId ?? 'item'}-${index}`}
                    result={result}
                    onSend={setSendProduct}
                    selected={searchBulk.isSelected(result)}
                    onSelectedChange={(value) => searchBulk.toggle(result, value)}
                    savedProduct={searchBulk.savedProducts[resultKey(result)] ?? null}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
