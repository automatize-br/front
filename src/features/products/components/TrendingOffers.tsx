import { useMemo, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Flame, Search } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import BulkSaveBar from './BulkSaveBar.tsx'
import ProductResultCard from './ProductResultCard.tsx'
import SendProductModal from './SendProductModal.tsx'
import { normalizeSearch } from '../../autoOffers/helpers.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import type { TrendingSort } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { resultKey } from '../productSaveInput.ts'
import { sortSearchResults } from '../sortSearchResults.ts'
import type { ResultSort } from '../sortSearchResults.ts'
import { useBulkSave } from '../useBulkSave.ts'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

const PAGE_SIZE = 50

const SORT_OPTIONS: { value: TrendingSort; label: string }[] = [
  { value: 'default', label: 'Ordem da Shopee' },
  { value: 'commission', label: 'Maior comissão' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
]

const RESULT_SORT_BY_TRENDING: Record<TrendingSort, ResultSort> = {
  default: 'relevance',
  commission: 'commission_desc',
  price_asc: 'price_asc',
  price_desc: 'price_desc',
}

export default function TrendingOffers() {
  const [sort, setSort] = useState<TrendingSort>('default')
  const [term, setTerm] = useState('')
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  const offers = useInfiniteQuery({
    queryKey: ['trending-offers', 'shopee', sort],
    queryFn: ({ pageParam }) => marketplaceApi.trendingOffers('shopee', { page: pageParam, limit: PAGE_SIZE, sort }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length === 0) return undefined
      const previousKeys = new Set(allPages.slice(0, -1).flatMap((page) => page.map(resultKey)))
      const hasNewItem = lastPage.some((item) => !previousKeys.has(resultKey(item)))
      if (!hasNewItem || allPages.length >= 20) return undefined
      return allPages.length + 1
    },
    staleTime: 5 * 60_000,
  })

  const items = useMemo(() => {
    const seen = new Set<string>()
    const merged: MarketplaceProductSearchResult[] = []
    for (const item of offers.data?.pages.flat() ?? []) {
      const key = resultKey(item)
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
    return merged
  }, [offers.data])

  const filtered = useMemo(() => {
    const search = normalizeSearch(term.trim())
    if (!search) return items
    return items.filter((item) => normalizeSearch(item.title ?? '').includes(search))
  }, [items, term])

  const sorted = useMemo(() => sortSearchResults(filtered, RESULT_SORT_BY_TRENDING[sort]), [filtered, sort])

  const bulk = useBulkSave(sorted)

  return (
    <div className="space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <Flame className="size-5 text-primary" aria-hidden />
          Produtos em alta na Shopee
        </h2>
        <p className="mt-1 text-sm text-muted">
          {sort === 'commission'
            ? 'Produtos com as maiores comissões da Shopee.'
            : 'Destaques da seleção Melhor performance da Shopee.'}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <InputField
            aria-label="Buscar nesta seleção"
            placeholder="Buscar nesta seleção"
            icon={<Search className="size-4" aria-hidden />}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <Select
          aria-label="Ordenar por"
          className="sm:w-56"
          value={sort}
          onChange={(value) => setSort(value as TrendingSort)}
          options={SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
        />
      </div>

      {offers.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-hover" />
          ))}
        </div>
      ) : offers.isError ? (
        <EmptyState
          icon={Flame}
          title="Não foi possível carregar os produtos em alta"
          description={toApiError(offers.error).message}
        />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="Nenhum produto em alta agora"
          description="Tente outra ordenação ou volte mais tarde."
        />
      ) : (
        <>
          <BulkSaveBar
            allSelected={bulk.allSelected}
            selectedCount={bulk.selectedKeys.size}
            selectableCount={bulk.selectableCount}
            saving={bulk.saving}
            onToggleAll={bulk.toggleAll}
            onSave={bulk.saveSelected}
          />
          <div role="list" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((result) => (
              <ProductResultCard
                key={resultKey(result)}
                result={result}
                onSend={setSendProduct}
                selected={bulk.isSelected(result)}
                onSelectedChange={(value) => bulk.toggle(result, value)}
                savedProduct={bulk.savedProducts[resultKey(result)] ?? null}
              />
            ))}
          </div>
          {offers.hasNextPage ? (
            <div className="flex justify-center pt-3">
              <Button variant="outline" loading={offers.isFetchingNextPage} onClick={() => void offers.fetchNextPage()}>
                Carregar mais
              </Button>
            </div>
          ) : null}
        </>
      )}

      <p className="text-[11px] text-muted">
        Seleção coletada da API de afiliados da Shopee; não representa o total da Shopee.
      </p>

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </div>
  )
}
