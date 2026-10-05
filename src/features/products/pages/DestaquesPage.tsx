import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PackageSearch, Search } from 'lucide-react'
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
// Destaques — feed de anúncios (produtos) das plataformas com API de afiliado
// (Shopee / AliExpress / Amazon). Usa as credenciais do PRÓPRIO usuário (a busca
// já entrega o link de afiliado). Ações: copiar link, salvar no catálogo e enviar.
// Sem plataforma com API conectada → empty state.
// ============================================================================

const QUICK_TERMS = ['fone de ouvido', 'smartwatch', 'air fryer', 'tênis', 'perfume']

export default function DestaquesPage() {
  const { data: capabilities, isLoading, isError: capabilitiesError } = useQuery({
    queryKey: ['platforms', 'capabilities'],
    queryFn: marketplaceApi.capabilities,
  })

  const searchable = useMemo(
    () => (capabilities ?? []).filter((capability) => capability.search === 'api').map((capability) => capability.marketplace),
    [capabilities],
  )

  const [selected, setSelected] = useState<Marketplace | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  const marketplace = selected ?? searchable[0] ?? null

  const search = useMutation({
    mutationFn: ({ marketplace: target, term }: { marketplace: Marketplace; term: string }) =>
      marketplaceApi.searchProducts(target, term, 1, 20),
    onSuccess: (items, variables) => {
      // Ignora respostas de uma plataforma que não está mais selecionada (race).
      if (variables.marketplace !== marketplace) return
      setResults(items)
      if (items.length === 0) toast.info('Nenhum produto encontrado.')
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Destaques</h1>
        <p className="mt-1 text-sm text-muted">
          Busque anúncios nas suas plataformas de afiliado e salve/enviar direto para os grupos. O link sai com a sua
          afiliação.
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
      ) : searchable.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="Nenhuma plataforma com busca disponível"
          description="Conecte Shopee, AliExpress ou Amazon com as credenciais de API em Plataformas para ver os anúncios aqui."
        />
      ) : (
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
                <Badge variant="neutral">{MARKETPLACE_LABELS[marketplace as Marketplace]}</Badge>{' '}
                {results.length} anúncio(s)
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
      )}

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
