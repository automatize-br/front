import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { safeExternalUrl, safeImageUrl } from '../../../utils/urlSafety.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  BookmarkX,
  Copy,
  ExternalLink,
  Package,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Sheet from '../../../components/ui/Sheet.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import SendProductModal from '../../products/components/SendProductModal.tsx'
import EditProductModal from '../../products/components/EditProductModal.tsx'
import BatchDispatchModal from '../components/BatchDispatchModal.tsx'
import SendLimitBanner from '../../plans/components/SendLimitBanner.tsx'
import CommissionBadge from '../components/CommissionBadge.tsx'
import { commissionLabel, commissionOf } from '../components/commission.ts'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'
import { isAutoOfferProduct } from '../../../types/product.ts'
import { formatBRL } from '../../../utils/format.ts'

// ============================================================================
// Minhas ofertas — biblioteca de ofertas SALVAS (favoritas). Envio, remoção da
// biblioteca (desfavoritar, idempotente) e detalhes. "Criar automação" entra em
// O3 (Ofertas automáticas). Preços em CENTAVOS (formatBRL ÷100).
// ============================================================================

// "Maior comissão" ordena do maior para o menor, em % (taxa) ou em R$ (valor
// por venda, em centavos). Oferta sem o dado fica no FIM da lista.
const SORT_OPTIONS = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'commission_desc', label: 'Maior comissão (%)' },
  { value: 'commission_value_desc', label: 'Maior comissão (R$)' },
  { value: 'discount_desc', label: 'Maior desconto' },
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

export default function OffersPage() {
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [sort, setSort] = useState<SortValue>('recent')
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [sendTarget, setSendTarget] = useState<IProduct | null>(null)
  const [editTarget, setEditTarget] = useState<IProduct | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<IProduct | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<IProduct | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [randomOpen, setRandomOpen] = useState(false)

  const search = useDebounced(searchInput)

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['products', 'offers', { search, sort, page }],
    queryFn: () => productApi.getAll({ favorite: true, page, limit: 20, ...(search ? { search } : {}), sort }),
  })

  // Remover da biblioteca = desfavoritar (idempotente) — NÃO apaga o produto
  const unsave = useMutation({
    mutationFn: (productId: string) => productApi.update(productId, { favorite: false }),
    onSuccess: (_data, productId) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      // Poda a oferta removida da seleção (não dispara algo que saiu das salvas)
      setSelectedIds((current) => {
        if (!current.has(productId)) return current
        const next = new Set(current)
        next.delete(productId)
        return next
      })
      // Recua a página se a remoção esvaziou a última página
      if (page > 1 && products.length === 1) setPage(page - 1)
      setConfirmRemove(null)
      setDetailId(null)
      toast.success('Oferta removida das salvas.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // Excluir do catálogo (de vez) — diferente de "remover das salvas".
  const remove = useMutation({
    mutationFn: (productId: string) => productApi.remove(productId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setConfirmDelete(null)
      setDetailId(null)
      toast.success('Oferta excluída do catálogo.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // "Limpar todas" AQUI = remover das SALVAS (não exclui do catálogo) — respeita o escopo.
  const clearSaved = useMutation({
    mutationFn: () => productApi.clearSaved(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setConfirmClearAll(false)
      setSelectedIds(new Set())
      setPage(1)
      toast.success('Todas as ofertas foram removidas das salvas.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const products = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const detail = detailId ? products.find((product) => product.productId === detailId) ?? null : null

  function isAvailable(product: IProduct): boolean {
    return product.status === 'ACTIVE'
  }

  async function copyAffiliate(product: IProduct) {
    await navigator.clipboard.writeText(product.affiliateUrl ?? product.originalUrl)
    toast.success('Link de afiliado copiado!')
  }

  function toggleSelect(productId: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }

  function selectAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current)
      for (const product of products) if (product.status === 'ACTIVE') next.add(product.productId)
      return next
    })
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Minhas ofertas</h1>
          <p className="mt-1 text-sm text-muted">
            Suas ofertas salvas, prontas para enviar aos grupos. {data ? `${data.total} salva(s).` : ''}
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

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <InputField
            aria-label="Buscar nas minhas ofertas"
            placeholder="Buscar nas minhas ofertas..."
            value={searchInput}
            onChange={(event) => {
              setPage(1)
              setSearchInput(event.target.value)
            }}
            icon={<Search className="size-4" aria-hidden />}
          />
          <Select
            aria-label="Ordenar por"
            value={sort}
            onChange={(value) => {
              setPage(1)
              setSort(value as SortValue)
            }}
            options={SORT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
          />
        </div>
      </Card>

      {/* Limite de disparos: aviso INFORMATIVO — a biblioteca não é bloqueada. */}
      <SendLimitBanner />

      {selectedIds.size > 0 ? (
        <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 backdrop-blur">
          <span role="status" aria-live="polite" className="text-sm text-ink">
            {selectedIds.size} oferta(s) selecionada(s)
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={selectAllVisible}>
              Selecionar todas
            </Button>
            <Button onClick={() => setRandomOpen(true)}>
              <Send className="size-4" aria-hidden />
              Enviar
            </Button>
            <Button variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Limpar
            </Button>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-72" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Não foi possível carregar suas ofertas"
          description="A fonte de ofertas falhou temporariamente. Tente novamente."
          action={
            <Button onClick={() => void refetch()}>
              <RefreshCw className="size-4" aria-hidden />
              Tentar novamente
            </Button>
          }
        />
      ) : products.length === 0 ? (
        search ? (
          <EmptyState
            icon={Search}
            title="Nenhuma oferta corresponde à busca"
            description="Ajuste a busca para ver suas ofertas salvas."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('')
                  setPage(1)
                }}
              >
                Limpar busca
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Package}
            title="Você ainda não salvou ofertas"
            description="Explore as ofertas do seu catálogo e salve as melhores para divulgar quando quiser."
            action={
              <Link to="/products">
                <Button variant="outline">Explorar ofertas</Button>
              </Link>
            }
          />
        )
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
                    <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-danger px-2 py-0.5 text-xs font-bold text-white">
                      -{product.discountPercentage}% OFF
                    </span>
                  )}
                  {!available && (
                    <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-hover px-2 py-0.5 text-[10px] font-bold text-muted">
                      Indisponível
                    </span>
                  )}
                  <label className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-surface/95 shadow-sm">
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${product.title}`}
                      title={available ? 'Selecionar para enviar' : 'Oferta indisponível'}
                      disabled={!available}
                      checked={selectedIds.has(product.productId)}
                      onChange={() => toggleSelect(product.productId)}
                    />
                  </label>
                </div>

                <div className="flex flex-1 flex-col p-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                    <MarketplaceLogo marketplace={product.marketplace} />
                    {MARKETPLACE_LABELS[product.marketplace]}
                    {isAutoOfferProduct(product) && (
                      <Badge variant="info" className="px-1.5 py-0 text-[9px] font-bold">
                        Automática
                      </Badge>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailId(product.productId)}
                    className="mt-1.5 line-clamp-2 min-h-10 text-left text-sm font-semibold leading-5 text-ink hover:text-primary"
                  >
                    {product.title}
                  </button>
                  {/* Preço à esquerda, comissão à direita (uma linha só). Se não
                      couber, a comissão quebra para a linha de baixo inteira. */}
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <b className="text-base text-ink">
                      {product.currentPrice !== null ? formatBRL(product.currentPrice) : 'Preço não informado'}
                    </b>
                    {hasDiscount && product.originalPrice !== null && (
                      <s className="text-[11px] text-muted">{formatBRL(product.originalPrice)}</s>
                    )}
                    <CommissionBadge
                      product={product}
                      priceCents={product.currentPrice}
                      showUnknown
                      className="ml-auto shrink-0 self-center"
                    />
                  </div>
                  {/* px-*! vence o px-4 do Button: ícones quadrados liberam espaço p/ "Enviar" */}
                  <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-2 pt-3">
                    <Button className="min-w-0 px-2!" disabled={!available} onClick={() => setSendTarget(product)}>
                      <Send className="size-4" aria-hidden />
                      <span className="truncate">Enviar</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="size-10 px-0!"
                      onClick={() => setEditTarget(product)}
                      aria-label="Editar anúncio"
                      title="Editar anúncio"
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                    <Button
                      variant="outline"
                      className="size-10 border-danger px-0! text-danger hover:bg-danger/5"
                      onClick={() => setConfirmDelete(product)}
                      aria-label="Excluir do catálogo"
                      title="Excluir do catálogo"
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

      {totalPages > 1 && !isError && (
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

            {isAutoOfferProduct(detail) && (
              <Badge variant="info" className="w-fit">
                Automática · Ofertas automáticas
              </Badge>
            )}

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
                <dt className="text-muted">Disponibilidade</dt>
                <dd className="font-medium text-ink">{isAvailable(detail) ? 'Disponível' : 'Indisponível'}</dd>
              </div>
              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 px-3 py-2">
                <dt className="text-muted">Comissão</dt>
                <dd className="font-medium text-ink">
                  {commissionOf(detail) ? (
                    <span className="text-success">
                      {commissionLabel(detail)}
                      <span className="ml-1 text-[11px] font-normal text-muted">por venda</span>
                    </span>
                  ) : (
                    <span className="text-muted">Não informada pela plataforma</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="grid gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={!isAvailable(detail)} onClick={() => setSendTarget(detail)}>
                  <Send className="size-4" aria-hidden />
                  Enviar
                </Button>
                <Button variant="outline" onClick={() => void copyAffiliate(detail)}>
                  <Copy className="size-4" aria-hidden />
                  Copiar link
                </Button>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setEditTarget(detail)
                  setDetailId(null)
                }}
              >
                <Pencil className="size-4" aria-hidden />
                Editar anúncio
              </Button>
              <Link to="/offers/automatic">
                <Button variant="outline" fullWidth>
                  <Sparkles className="size-4" aria-hidden />
                  Criar automação
                </Button>
              </Link>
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
                <BookmarkX className="size-4" aria-hidden />
                Remover das salvas
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <AlertDialog
        open={confirmRemove !== null}
        title="Remover das minhas ofertas?"
        description={
          confirmRemove
            ? `"${confirmRemove.title}" sairá da sua biblioteca. Ela continua no catálogo — você pode salvá-la novamente em Explorar ofertas.`
            : undefined
        }
        confirmLabel="Remover"
        variant="danger"
        loading={unsave.isPending}
        onConfirm={() => confirmRemove && unsave.mutate(confirmRemove.productId)}
        onClose={() => setConfirmRemove(null)}
      />

      <AlertDialog
        open={confirmDelete !== null}
        title="Excluir do catálogo?"
        description={
          confirmDelete
            ? `"${confirmDelete.title}" será excluída do seu catálogo. Você poderá adicioná-la novamente depois.`
            : undefined
        }
        confirmLabel="Excluir"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.productId)}
        onClose={() => setConfirmDelete(null)}
      />

      <AlertDialog
        open={confirmClearAll}
        title="Limpar todas as salvas?"
        description={`Isso remove as ${products.length} ofertas das SALVAS. Elas continuam no catálogo — você pode salvá-las novamente em Explorar ofertas.`}
        confirmLabel="Limpar todas"
        variant="danger"
        loading={clearSaved.isPending}
        onConfirm={() => clearSaved.mutate()}
        onClose={() => setConfirmClearAll(false)}
      />

      {sendTarget && <SendProductModal product={sendTarget} onClose={() => setSendTarget(null)} />}
      {editTarget && <EditProductModal key={editTarget.productId} product={editTarget} onClose={() => setEditTarget(null)} />}
      {randomOpen ? (
        <BatchDispatchModal
          productIds={[...selectedIds]}
          onClose={() => {
            setRandomOpen(false)
            setSelectedIds(new Set())
          }}
        />
      ) : null}
    </div>
  )
}
