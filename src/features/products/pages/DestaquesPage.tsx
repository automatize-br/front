import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Globe, PackageSearch, Search } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import PlatformSelect from '../components/PlatformSelect.tsx'
import ProductResultCard from '../components/ProductResultCard.tsx'
import SendProductModal from '../components/SendProductModal.tsx'
import { RESULT_SORT_OPTIONS, sortSearchResults } from '../sortSearchResults.ts'
import type { ResultSort } from '../sortSearchResults.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

const DEFAULT_BROWSE_URLS: Partial<Record<Marketplace, string>> = {
  mercadolivre: 'https://www.mercadolivre.com.br/ofertas',
}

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
        .filter((capability) => (capability.browse ?? 'scrape') === 'scrape' && connected.has(capability.marketplace) && capability.marketplace !== 'shopee')
        .map((capability) => capability.marketplace),
    [capabilities, connected],
  )

  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  const [browseUrl, setBrowseUrl] = useState<string | null>(null)
  const [browseResults, setBrowseResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sort, setSort] = useState<ResultSort>('relevance')

  const platforms = useMemo(() => [...searchable, ...browseable.filter((item) => !searchable.includes(item))], [searchable, browseable])
  const platformOptions = useMemo(
    () => platforms.map((item) => ({ marketplace: item, enabled: true, hint: searchable.includes(item) ? 'Busca por termo' : 'Coleta por URL' })),
    [platforms, searchable],
  )
  const marketplace = selected ?? platforms[0] ?? null
  const isBrowse = marketplace !== null && !searchable.includes(marketplace)
  const effectiveBrowseUrl = browseUrl ?? (marketplace ? DEFAULT_BROWSE_URLS[marketplace] ?? '' : '')
  const sortedResults = useMemo(() => sortSearchResults(results, sort), [results, sort])
  const sortedBrowseResults = useMemo(() => sortSearchResults(browseResults, sort), [browseResults, sort])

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
    mutationFn: ({ marketplace: target, url }: { marketplace: Marketplace; url: string }) =>
      marketplaceApi.browseOffers(target, { url, limit: 24 }),
    onSuccess: (items, variables) => {
      if (variables.marketplace !== marketplace) return
      setBrowseResults(items)
      if (items.length === 0) toast.info('Nenhuma oferta extraída desta página agora.')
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
  }

  function runBrowse() {
    if (browse.isPending || !marketplace) return
    const url = effectiveBrowseUrl.trim()
    if (url.length < 8) return
    setBrowseResults([])
    browse.mutate({ marketplace, url })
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
          Cole o link de uma loja do Mercado Livre, Amazon ou AliExpress e os produtos dela.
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
                        placeholder="Cole a URL da página de ofertas/ofertas desta loja"
                        icon={<Globe className="size-4" aria-hidden />}
                        value={effectiveBrowseUrl}
                        onChange={(event) => setBrowseUrl(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') runBrowse()
                        }}
                      />
                    </div>
                    <div className="sm:w-44 sm:shrink-0">{sortPicker}</div>
                    <Button className="shrink-0 sm:h-11" loading={browse.isPending} disabled={effectiveBrowseUrl.trim().length < 8} onClick={runBrowse}>
                      <Globe className="size-4" aria-hidden />
                      Coletar ofertas
                    </Button>
                  </div>
                </div>

                <p className="text-[11px] text-muted">
                  Coleta sob demanda: lemos a página informada e geramos o <strong>seu link de afiliado</strong> em cada
                  oferta. É best-effort — depende do layout e de bloqueio da plataforma (pode não retornar nada).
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
                    <div className="sm:w-44 sm:shrink-0">{sortPicker}</div>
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
            browse.isPending ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-hover" />
                ))}
              </div>
            ) : browseResults.length === 0 ? (
              <Card className="p-4">
                <EmptyState
                  icon={Globe}
                  title="Cole a URL de uma página de ofertas"
                  description="Ex.: a página de ofertas ou uma categoria da loja. Tentamos extrair os anúncios e aplicar o seu link."
                />
              </Card>
            ) : (
              <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {sortedBrowseResults.map((result, index) => (
                  <ProductResultCard key={`${result.externalProductId ?? 'item'}-${index}`} result={result} onSend={setSendProduct} />
                ))}
              </div>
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
            <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {sortedResults.map((result, index) => (
                <ProductResultCard key={`${result.externalProductId ?? 'item'}-${index}`} result={result} onSend={setSendProduct} />
              ))}
            </div>
          )}
        </>
      )}

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
