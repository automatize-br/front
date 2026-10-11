import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { safeExternalUrl, safeImageUrl } from '../../../utils/urlSafety.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Bookmark,
  BookmarkCheck,
  Copy,
  ExternalLink,
  Package,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Popover from '../../../components/ui/Popover.tsx'
import Select from '../../../components/ui/Select.tsx'
import Sheet from '../../../components/ui/Sheet.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Slider from '../../../components/ui/Slider.tsx'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'
import { formatBRL } from '../../../utils/format.ts'
import MarketplaceLogo from '../components/MarketplaceLogo.tsx'
import SendProductModal from '../components/SendProductModal.tsx'

// ============================================================================
// Explorar ofertas — catálogo do usuário no padrão do mock: busca, filtros
// (plataforma, faixa de preço, comissão), grade de cards, painel de
// detalhes (Sheet) e "Salvar" (favorito). Preços em CENTAVOS (formatBRL ÷100).
// ============================================================================

const SORT_OPTIONS = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'discount_desc', label: 'Maior desconto' },
  { value: 'commission_desc', label: 'Maior comissão' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
] as const

type SortValue = (typeof SORT_OPTIONS)[number]['value']

function useDebounced<T>(value: T, ms = 350): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

function parseMoneyInput(raw: string): { text: string; cents: number | undefined } {
  const digits = raw.replace(/\D/g, '').slice(0, 9)
  if (!digits) return { text: '', cents: undefined }
  const cents = Number(digits)
  return { text: formatBRL(cents), cents }
}

interface FilterFieldsProps {
  marketplace: Marketplace | ''
  onMarketplace: (value: Marketplace | '') => void
  minPriceText: string
  onMinPrice: (value: string) => void
  maxPriceText: string
  onMaxPrice: (value: string) => void
  minCommission: number
  onCommission: (value: number) => void
  sort: SortValue
  onSort: (value: SortValue) => void
  priceError: boolean
}

function FilterFields(props: FilterFieldsProps) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Plataforma"
          value={props.marketplace}
          onChange={(event) => props.onMarketplace(event.target.value as Marketplace | '')}
          options={[
            { value: '', label: 'Todas as plataformas' },
            ...MARKETPLACES.map((item) => ({ value: item, label: MARKETPLACE_LABELS[item] })),
          ]}
        />
        <InputField
          label="Preço mínimo"
          placeholder="R$ 0,00"
          inputMode="numeric"
          value={props.minPriceText}
          onChange={(event) => props.onMinPrice(event.target.value)}
        />
        <InputField
          label="Preço máximo"
          placeholder="Sem limite"
          inputMode="numeric"
          error={props.priceError ? 'Mínimo maior que o máximo' : null}
          value={props.maxPriceText}
          onChange={(event) => props.onMaxPrice(event.target.value)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-medium text-ink">Comissão mínima</span>
            <span className="text-muted">{props.minCommission > 0 ? `${props.minCommission}%` : 'Sem mínimo'}</span>
          </div>
          <Slider
            min={0}
            max={100}
            step={1}
            value={props.minCommission}
            aria-label="Comissão mínima"
            onChange={props.onCommission}
          />
        </div>
        <Select
          aria-label="Ordenar por"
          className="h-11 self-end"
          value={props.sort}
          onChange={(event) => props.onSort(event.target.value as SortValue)}
          options={SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
        />
      </div>
    </div>
  )
}

export default function ProductsPage() {
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [marketplace, setMarketplace] = useState<Marketplace | ''>('')
  const [minPriceText, setMinPriceText] = useState('')
  const [maxPriceText, setMaxPriceText] = useState('')
  const [minCommission, setMinCommission] = useState(0)
  const [sort, setSort] = useState<SortValue>('recent')
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [sendTarget, setSendTarget] = useState<IProduct | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<IProduct | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  // Debounce da busca e dos filtros numéricos (evita 1 request por tecla/arrasto)
  const search = useDebounced(searchInput)
  const debouncedMinPrice = useDebounced(minPriceText)
  const debouncedMaxPrice = useDebounced(maxPriceText)
  const debouncedCommission = useDebounced(minCommission)

  const minPrice = useMemo(() => parseMoneyInput(debouncedMinPrice).cents, [debouncedMinPrice])
  const maxPrice = useMemo(() => parseMoneyInput(debouncedMaxPrice).cents, [debouncedMaxPrice])
  const priceError = minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['products', { search, marketplace, minPrice, maxPrice, minCommission: debouncedCommission, sort, page }],
    enabled: !priceError,
    queryFn: () =>
      productApi.getAll({
        page,
        limit: 20,
        ...(search ? { search } : {}),
        ...(marketplace ? { marketplace } : {}),
        ...(minPrice !== undefined ? { minPrice } : {}),
        ...(maxPrice !== undefined ? { maxPrice } : {}),
        ...(debouncedCommission > 0 ? { minCommissionPercent: debouncedCommission } : {}),
        sort,
      }),
  })

  const toggleFavorite = useMutation({
    mutationFn: (productId: string) => productApi.toggleFavorite(productId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['products'] }),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (productId: string) => productApi.remove(productId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      // Recua a página se a exclusão esvaziou a última página
      if (page > 1 && products.length === 1) setPage(page - 1)
      setConfirmRemove(null)
      setDetailId(null)
      toast.success('Oferta excluída do catálogo.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const removeAll = useMutation({
    mutationFn: () => productApi.removeAll(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setConfirmClearAll(false)
      setPage(1)
      toast.success('Todas as ofertas foram excluídas.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const products = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const activeCount =
    (marketplace ? 1 : 0) +
    (minPrice !== undefined ? 1 : 0) +
    (maxPrice !== undefined ? 1 : 0) +
    (minCommission > 0 ? 1 : 0)
  const hasFilters = activeCount > 0 || Boolean(search)
  // Detalhe "vivo": reflete favorito/exclusão após o refetch da lista
  const detail = detailId ? products.find((product) => product.productId === detailId) ?? null : null

  function resetFilters() {
    setSearchInput('')
    setMarketplace('')
    setMinPriceText('')
    setMaxPriceText('')
    setMinCommission(0)
    setSort('recent')
    setPage(1)
  }

  async function copyAffiliate(product: IProduct) {
    await navigator.clipboard.writeText(product.affiliateUrl ?? product.originalUrl)
    toast.success('Link de afiliado copiado!')
  }

  function isAvailable(product: IProduct): boolean {
    return product.status === 'ACTIVE'
  }

  const filterFields = (
    <FilterFields
      marketplace={marketplace}
      onMarketplace={(value) => {
        setPage(1)
        setMarketplace(value)
      }}
      minPriceText={minPriceText}
      onMinPrice={(value) => {
        setPage(1)
        setMinPriceText(parseMoneyInput(value).text)
      }}
      maxPriceText={maxPriceText}
      onMaxPrice={(value) => {
        setPage(1)
        setMaxPriceText(parseMoneyInput(value).text)
      }}
      minCommission={minCommission}
      onCommission={(value) => {
        setPage(1)
        setMinCommission(value)
      }}
      sort={sort}
      onSort={(value) => {
        setPage(1)
        setSort(value)
      }}
      priceError={priceError}
    />
  )

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Explorar ofertas</h1>
          <p className="mt-1 text-sm text-muted">
            Tudo que você importou. {data ? `${data.total} resultado(s).` : 'Salve as melhores para divulgar.'}
          </p>
        </div>
        {products.length > 0 && (
          <Button
            variant="outline"
            className="border-danger text-danger hover:bg-danger/5"
            onClick={() => setConfirmClearAll(true)}
          >
            <Trash2 className="size-4" aria-hidden />
            Limpar todas
          </Button>
        )}
      </div>

      {/* Busca + filtros mobile */}
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <InputField
            aria-label="Buscar ofertas"
            placeholder="Busque por produto ou ID..."
            value={searchInput}
            onChange={(event) => {
              setPage(1)
              setSearchInput(event.target.value)
            }}
            icon={<Search className="size-4" aria-hidden />}
          />
        </div>
        <div className="hidden">
          <Popover
            align="end"
            className="w-[min(20rem,calc(100vw-2rem))] max-h-[70vh] overflow-y-auto"
            trigger={(props) => (
              <Button variant="outline" className="h-11" {...props}>
                <SlidersHorizontal className="size-4" aria-hidden />
                Filtros{activeCount > 0 ? ` (${activeCount})` : ''}
              </Button>
            )}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">Refinar busca</h2>
                {hasFilters && (
                  <Button variant="ghost" className="h-8 px-2" onClick={resetFilters}>
                    <X className="size-3.5" aria-hidden />
                    Limpar
                  </Button>
                )}
              </div>
              {filterFields}
            </div>
          </Popover>
        </div>
      </div>

      {/* Filtros (desktop) — OCULTOS a pedido (mantidos para reativar depois) */}
      <Card className="hidden p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden />
            Refinar busca
          </h2>
          {hasFilters && (
            <Button variant="ghost" className="h-8 px-2" onClick={resetFilters}>
              <X className="size-3.5" aria-hidden />
              Limpar filtros
            </Button>
          )}
        </div>
        {filterFields}
      </Card>

      {/* Grade */}
      {priceError ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="Faixa de preço inválida"
          description="O preço mínimo não pode ser maior que o máximo."
          action={
            <Button variant="outline" onClick={() => { setMinPriceText(''); setMaxPriceText('') }}>
              Limpar faixa de preço
            </Button>
          }
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-72" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Não foi possível carregar as ofertas"
          description="A fonte de ofertas falhou temporariamente. Tente novamente."
          action={
            <Button onClick={() => void refetch()}>
              <RefreshCw className="size-4" aria-hidden />
              Tentar novamente
            </Button>
          }
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Nenhuma oferta encontrada"
          description="Converta links de produtos dos marketplaces para montar seu catálogo de ofertas."
          action={
            <Link to="/link-conversion">
              <Button variant="outline">Adicionar via Conversão de Link</Button>
            </Link>
          }
        />
      ) : (
        <div className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isFetching ? 'opacity-60' : ''}`}>
          {products.map((product) => {
            const available = isAvailable(product)
            const hasDiscount =
              product.discountPercentage !== null && product.discountPercentage > 0 &&
              product.originalPrice !== null && product.originalPrice > (product.currentPrice ?? 0)
            return (
              <Card key={product.productId} className="flex flex-col overflow-hidden">
                <div className="relative flex aspect-square items-center justify-center bg-canvas">
                  <button
                    type="button"
                    onClick={() => setDetailId(product.productId)}
                    className="flex h-full w-full items-center justify-center"
                    aria-label={`Ver detalhes de ${product.title}`}
                  >
                    {product.images[0] ? (
                      <img
                        src={safeImageUrl(product.images[0])}
                        alt={product.title}
                        className={`h-full w-full object-contain ${available ? '' : 'opacity-50 grayscale'}`}
                        loading="lazy"
                      />
                    ) : (
                      <Package className="size-10 text-muted/50" aria-hidden />
                    )}
                  </button>
                  {hasDiscount && (
                    <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-danger px-2 py-0.5 text-xs font-bold text-white">
                      -{product.discountPercentage}% OFF
                    </span>
                  )}
                  {!available && (
                    <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-hover px-2 py-0.5 text-[10px] font-bold text-muted">
                      Indisponível
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleFavorite.mutate(product.productId)}
                    className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-surface/90 shadow-sm transition-colors hover:bg-surface"
                    aria-label={product.favorite ? 'Remover das salvas' : 'Salvar oferta'}
                  >
                    <Bookmark
                      className={`size-4 ${product.favorite ? 'fill-primary text-primary' : 'text-muted'}`}
                      aria-hidden
                    />
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                    <MarketplaceLogo marketplace={product.marketplace} />
                    {MARKETPLACE_LABELS[product.marketplace]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailId(product.productId)}
                    className="mt-1.5 line-clamp-2 min-h-10 text-left text-sm font-semibold leading-5 text-ink hover:text-primary"
                  >
                    {product.title}
                  </button>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    {product.currentPrice !== null ? (
                      <b className="text-base text-ink">{formatBRL(product.currentPrice)}</b>
                    ) : (
                      <span className="text-sm text-muted">Preço não informado</span>
                    )}
                    {hasDiscount && product.originalPrice !== null && (
                      <s className="text-[11px] text-muted">{formatBRL(product.originalPrice)}</s>
                    )}
                  </div>
                  {product.commissionPercent !== null && (
                    <p className="mt-1 text-xs text-muted">
                      Comissão <b className="text-primary">{product.commissionPercent}%</b>
                      {product.commissionValue !== null ? ` (${formatBRL(product.commissionValue)})` : ''}
                    </p>
                  )}

                  <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-2 pt-3">
                    <Button className="min-w-0 px-2" disabled={!available} onClick={() => setSendTarget(product)}>
                      <Send className="size-4" aria-hidden />
                      <span className="truncate">Enviar</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="px-2"
                      onClick={() => toggleFavorite.mutate(product.productId)}
                      aria-label={product.favorite ? 'Remover das salvas' : 'Salvar oferta'}
                      title={product.favorite ? 'Remover das salvas' : 'Salvar oferta'}
                    >
                      {product.favorite ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
                    </Button>
                    <Button
                      variant="outline"
                      className="border-danger px-2 text-danger hover:bg-danger/5"
                      onClick={() => setConfirmRemove(product)}
                      aria-label="Excluir oferta"
                      title="Excluir oferta"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Paginação */}
      {totalPages > 1 && !isError && !priceError && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
            Anterior
          </Button>
          <span className="text-sm text-muted">
            Página {page} de {totalPages}
          </span>
          <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
            Próxima
          </Button>
        </div>
      )}

      {/* Detalhes */}
      <Sheet
        open={detail !== null}
        onClose={() => setDetailId(null)}
        title={detail?.title ?? 'Detalhes da oferta'}
        description={detail ? MARKETPLACE_LABELS[detail.marketplace] : undefined}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-canvas">
              {detail.images[0] ? (
                <img src={safeImageUrl(detail.images[0])} alt={detail.title} className="h-full w-full object-contain" />
              ) : (
                <Package className="size-12 text-muted/50" aria-hidden />
              )}
            </div>

            <div className="flex items-baseline gap-2">
              {detail.currentPrice !== null && <b className="text-2xl text-ink">{formatBRL(detail.currentPrice)}</b>}
              {detail.originalPrice !== null && detail.originalPrice > (detail.currentPrice ?? 0) && (
                <s className="text-sm text-muted">{formatBRL(detail.originalPrice)}</s>
              )}
              {detail.discountPercentage !== null && detail.discountPercentage > 0 && (
                <span className="text-sm font-bold text-primary">-{detail.discountPercentage}%</span>
              )}
            </div>

            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 px-3 py-2">
                <dt className="text-muted">Plataforma</dt>
                <dd className="font-medium text-ink">{MARKETPLACE_LABELS[detail.marketplace]}</dd>
              </div>
              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 px-3 py-2">
                <dt className="text-muted">Comissão</dt>
                <dd className="font-medium text-ink">
                  {detail.commissionPercent !== null
                    ? `${detail.commissionPercent}%${detail.commissionValue !== null ? ` (${formatBRL(detail.commissionValue)})` : ''}`
                    : 'Não informada'}
                </dd>
              </div>
              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 px-3 py-2">
                <dt className="text-muted">Disponibilidade</dt>
                <dd className="font-medium text-ink">{isAvailable(detail) ? 'Disponível' : 'Indisponível'}</dd>
              </div>
            </dl>

            <div className="grid gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => toggleFavorite.mutate(detail.productId)}>
                  {detail.favorite ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
                  {detail.favorite ? 'Salvo' : 'Salvar'}
                </Button>
                <Button disabled={!isAvailable(detail)} onClick={() => setSendTarget(detail)}>
                  <Send className="size-4" aria-hidden />
                  Enviar
                </Button>
              </div>
              <Button variant="outline" onClick={() => void copyAffiliate(detail)}>
                <Copy className="size-4" aria-hidden />
                Copiar link de afiliado
              </Button>
              <a href={safeExternalUrl(detail.affiliateUrl ?? detail.originalUrl)} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" fullWidth>
                  <ExternalLink className="size-4" aria-hidden />
                  Ver na plataforma
                </Button>
              </a>
              <Button
                variant="outline"
                className="border-danger text-danger hover:bg-danger/5"
                onClick={() => setConfirmRemove(detail)}
              >
                <Trash2 className="size-4" aria-hidden />
                Excluir do catálogo
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <AlertDialog
        open={confirmRemove !== null}
        title="Excluir do catálogo?"
        description={
          confirmRemove
            ? `"${confirmRemove.title}" sairá do seu catálogo. Você poderá adicioná-la novamente depois.`
            : undefined
        }
        confirmLabel="Excluir"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => confirmRemove && remove.mutate(confirmRemove.productId)}
        onClose={() => setConfirmRemove(null)}
      />

      <AlertDialog
        open={confirmClearAll}
        title="Limpar todas as ofertas?"
        description={`Isso remove TODAS as ${products.length} ofertas do seu catálogo. Essa ação não pode ser desfeita.`}
        confirmLabel="Limpar todas"
        variant="danger"
        loading={removeAll.isPending}
        onConfirm={() => removeAll.mutate()}
        onClose={() => setConfirmClearAll(false)}
      />

      {sendTarget && <SendProductModal product={sendTarget} onClose={() => setSendTarget(null)} />}
    </div>
  )
}
