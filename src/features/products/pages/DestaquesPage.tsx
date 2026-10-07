import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Globe, PackageSearch, Search } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import ProductResultRow from '../components/ProductResultRow.tsx'
import SendProductModal from '../components/SendProductModal.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// Destaques — anúncios das plataformas. Dois modos:
//   • Buscar (API): plataformas com API oficial (Shopee/AliExpress/Amazon).
//   • Explorar página: coleta SOB DEMANDA de uma página da plataforma (mesmo sem
//     API) — lemos o HTML e geramos o SEU link de afiliado em cada oferta.
// Ações em ambos: copiar link, salvar no catálogo e enviar.
// ============================================================================

const QUICK_TERMS = ['fone de ouvido', 'smartwatch', 'air fryer', 'tênis', 'perfume']

// Sugestões de página de ofertas (o usuário pode trocar por qualquer URL da loja).
const DEFAULT_BROWSE_URLS: Partial<Record<Marketplace, string>> = {
  mercadolivre: 'https://www.mercadolivre.com.br/ofertas',
}

type Mode = 'search' | 'browse'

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
    () => (capabilities ?? []).filter((capability) => capability.search === 'api' && capability.marketplace !== 'shopee').map((capability) => capability.marketplace),
    [capabilities],
  )
  // Explorar página: só plataformas com coleta disponível E já conectadas (o link
  // precisa sair com a afiliação do usuário). Shopee fica de fora aqui (usa API no modo Buscar).
  const browseable = useMemo(
    () =>
      (capabilities ?? [])
        .filter((capability) => (capability.browse ?? 'scrape') === 'scrape' && connected.has(capability.marketplace) && capability.marketplace !== 'shopee')
        .map((capability) => capability.marketplace),
    [capabilities, connected],
  )

  const [mode, setMode] = useState<Mode | null>(null)
  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  // Modo "Explorar página"
  const [browseMarketplace, setBrowseMarketplace] = useState<Marketplace | null>(null)
  const [browseUrl, setBrowseUrl] = useState('')
  const [browseResults, setBrowseResults] = useState<MarketplaceProductSearchResult[]>([])

  // Sem toggle explícito: usa Buscar se houver plataforma com API; senão Explorar.
  const activeMode: Mode = mode ?? (searchable.length > 0 ? 'search' : 'browse')

  const marketplace = selected ?? searchable[0] ?? null
  const browseTarget = browseMarketplace ?? browseable[0] ?? null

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
      if (variables.marketplace !== browseTarget) return
      setBrowseResults(items)
      if (items.length === 0) toast.info('Nenhuma oferta extraída desta página agora.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function runSearch(term?: string) {
    if (search.isPending || !marketplace) return
    const value = (term ?? query).trim()
    if (term !== undefined) setQuery(term)
    if (value.length < 2) return
    setResults([])
    search.mutate({ marketplace, term: value })
  }

  function changeMarketplace(next: Marketplace) {
    setSelected(next)
    setResults([])
  }

  function changeBrowseMarketplace(next: Marketplace) {
    setBrowseMarketplace(next)
    setBrowseUrl(DEFAULT_BROWSE_URLS[next] ?? '')
    setBrowseResults([])
  }

  function runBrowse() {
    if (browse.isPending || !browseTarget) return
    const url = browseUrl.trim()
    if (url.length < 8) return
    setBrowseResults([])
    browse.mutate({ marketplace: browseTarget, url })
  }

  const nothing = searchable.length === 0 && browseable.length === 0
  const showTabs = searchable.length > 0 && browseable.length > 0

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Destaques</h1>
        <p className="mt-1 text-sm text-muted">
          Encontre anúncios nas suas plataformas e salve/enviar direto para os grupos. O link sai com a sua afiliação.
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
          {showTabs ? (
            <div role="tablist" aria-label="Modo de descoberta" className="flex w-fit rounded-lg border border-line bg-surface p-1 text-sm font-semibold">
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'search'}
                className={`rounded-md px-4 py-1.5 ${activeMode === 'search' ? 'bg-primary text-white' : 'text-muted hover:bg-hover'}`}
                onClick={() => setMode('search')}
              >
                Buscar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'browse'}
                className={`rounded-md px-4 py-1.5 ${activeMode === 'browse' ? 'bg-primary text-white' : 'text-muted hover:bg-hover'}`}
                onClick={() => setMode('browse')}
              >
                Explorar página
              </button>
            </div>
          ) : null}

          {activeMode === 'search' && searchable.length > 0 ? (
            <>
              <Card className="space-y-4 p-4">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Plataformas">
                  {searchable.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={marketplace === item}
                      onClick={() => changeMarketplace(item)}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                        marketplace === item ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
                      }`}
                    >
                      {MARKETPLACE_LABELS[item]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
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
                  <Button loading={search.isPending} disabled={!marketplace || query.trim().length < 2} onClick={() => runSearch()}>
                    Buscar
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">Buscas rápidas:</span>
                  {QUICK_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      disabled={search.isPending}
                      className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-ink hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => runSearch(term)}
                    >
                      {term}
                    </button>
                  ))}
                </div>

                {results.length > 0 ? (
                  <p className="text-xs text-muted">
                    <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace as Marketplace]}</Badge> {results.length} anúncio(s)
                  </p>
                ) : null}
              </Card>

              <Card className="p-4">
                {search.isPending ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((index) => (
                      <div key={index} className="h-16 animate-pulse rounded-lg bg-hover" />
                    ))}
                  </div>
                ) : results.length === 0 ? (
                  <EmptyState
                    icon={PackageSearch}
                    title="Busque um produto"
                    description="Digite um termo (ou use uma busca rápida) para ver anúncios desta plataforma."
                  />
                ) : (
                  <div role="list" aria-live="polite" className="space-y-2">
                    {results.map((result, index) => (
                      <ProductResultRow key={`${result.externalProductId ?? 'item'}-${index}`} result={result} onSend={setSendProduct} />
                    ))}
                  </div>
                )}
              </Card>
            </>
          ) : (
            <>
              <Card className="space-y-4 p-4">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Plataformas">
                  {browseable.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={browseTarget === item}
                      onClick={() => changeBrowseMarketplace(item)}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                        browseTarget === item ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
                      }`}
                    >
                      {MARKETPLACE_LABELS[item]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <InputField
                    aria-label="URL da página de ofertas"
                    placeholder="Cole a URL da página de ofertas/ofertas desta loja"
                    icon={<Globe className="size-4" aria-hidden />}
                    value={browseUrl}
                    onChange={(event) => setBrowseUrl(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') runBrowse()
                    }}
                  />
                  <Button loading={browse.isPending} disabled={!browseTarget || browseUrl.trim().length < 8} onClick={runBrowse}>
                    <Globe className="size-4" aria-hidden />
                    Coletar ofertas
                  </Button>
                </div>

                <p className="text-[11px] text-muted">
                  Coleta sob demanda: lemos a página informada e geramos o <strong>seu link de afiliado</strong> em cada
                  oferta. É best-effort — depende do layout e de bloqueio da plataforma (pode não retornar nada).
                </p>

                {browseResults.length > 0 ? (
                  <p className="text-xs text-muted">
                    <Badge variant="neutral">{MARKETPLACE_LABELS[browseTarget as Marketplace]}</Badge> {browseResults.length} oferta(s)
                  </p>
                ) : null}
              </Card>

              <Card className="p-4">
                {browse.isPending ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((index) => (
                      <div key={index} className="h-16 animate-pulse rounded-lg bg-hover" />
                    ))}
                  </div>
                ) : browseResults.length === 0 ? (
                  <EmptyState
                    icon={Globe}
                    title="Cole a URL de uma página de ofertas"
                    description="Ex.: a página de ofertas ou uma categoria da loja. Tentamos extrair os anúncios e aplicar o seu link."
                  />
                ) : (
                  <div role="list" aria-live="polite" className="space-y-2">
                    {browseResults.map((result, index) => (
                      <ProductResultRow key={`${result.externalProductId ?? 'item'}-${index}`} result={result} onSend={setSendProduct} />
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </>
      )}

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
