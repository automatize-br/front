import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bookmark, Check, Copy, ExternalLink, Send, ShoppingBag } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import MarketplaceLogo from './MarketplaceLogo.tsx'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { MARKETPLACE_LABELS, PRODUCT_CATEGORY_LABELS, REVIEW_REASON_LABELS } from '../../../types/marketplace.ts'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

export default function ProductResultCard({
  result,
  onSend,
}: {
  result: MarketplaceProductSearchResult
  onSend: (product: IProduct) => void
}) {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState<IProduct | null>(null)
  const link = result.affiliateUrl || result.permalink || ''
  const originalUrl = result.permalink ?? ''

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success('Link copiado!')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  const save = useMutation({
    mutationFn: () =>
      productApi.create({
        marketplace: result.marketplace,
        title: result.title ?? '',
        originalUrl,
        externalProductId: result.externalProductId,
        images: result.image ? [result.image] : [],
        currentPrice: result.price,
        originalPrice: result.originalPrice,
        commissionPercent:
          result.commissionRate != null ? Math.min(100, Math.max(0, result.commissionRate)) : null,
        affiliateUrl: result.affiliateUrl,
        favorite: true,
        ...(result.extractionSource ? { extractionSource: result.extractionSource } : {}),
        ...(result.needsReview !== undefined ? { needsReview: result.needsReview } : {}),
        ...(result.reviewReasons ? { reviewReasons: result.reviewReasons } : {}),
        ...(result.aiModelVersion !== undefined ? { aiModelVersion: result.aiModelVersion } : {}),
      }),
    onSuccess: async (product) => {
      let view = product
      if (!product.favorite) {
        try {
          view = await productApi.update(product.productId, { favorite: true })
        } catch {
          view = product
        }
      }
      setSaved(view)
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Produto salvo! Já pode enviar aos grupos.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const discount =
    result.originalPrice && result.price !== null && result.originalPrice > result.price
      ? Math.round((1 - result.price / result.originalPrice) * 100)
      : null
  return (
    <div role="listitem" className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative aspect-square bg-canvas">
        {result.image ? (
          <img src={result.image} alt="" aria-hidden loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center text-muted">
            <ShoppingBag className="size-10" aria-hidden />
          </span>
        )}
        {discount ? (
          <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white">
            -{discount}% OFF
          </span>
        ) : null}
        <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-1 text-[11px] font-semibold text-white">
          <MarketplaceLogo marketplace={result.marketplace} />
          {MARKETPLACE_LABELS[result.marketplace]}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          {result.categoryReview ? (
            <span className="rounded-full bg-hover px-2.5 py-0.5 text-[11px] text-muted">Categoria a revisar</span>
          ) : result.categories?.[0] ? (
            <span className="rounded-full bg-hover px-2.5 py-0.5 text-[11px] text-muted">
              {PRODUCT_CATEGORY_LABELS[result.categories[0]] ?? result.categories[0]}
            </span>
          ) : null}
          {result.needsReview ? (
            <span
              title={
                result.reviewReasons && result.reviewReasons.length > 0
                  ? `Revisar antes de enviar: ${result.reviewReasons
                      .map((reason) => REVIEW_REASON_LABELS[reason] ?? reason)
                      .join(', ')}`
                  : 'Revisar antes de enviar'
              }
            >
              <Badge variant="warning">Revisar</Badge>
            </span>
          ) : null}
          {!result.affiliateUrl ? <Badge variant="warning">sem afiliado</Badge> : null}
        </div>

        <p className="truncate text-sm font-semibold text-ink" title={result.title ?? undefined}>
          {result.title ?? 'Produto'}
        </p>

        <div className="flex items-end justify-between gap-2 rounded-lg bg-canvas/60 px-3 py-2">
          <div>
            {discount ? <s className="block text-[11px] text-muted">{formatBRL(result.originalPrice)}</s> : null}
            {result.price !== null ? (
              <b className="text-lg text-ink">{formatBRL(result.price)}</b>
            ) : (
              <span className="text-sm text-muted">Preço não informado</span>
            )}
          </div>
        </div>

        <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-2 pt-1">
          {saved ? (
            <Button className="min-w-0 px-2" onClick={() => onSend(saved)}>
              <Send className="size-4" aria-hidden />
              <span className="truncate">Enviar</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              className="min-w-0 px-2"
              loading={save.isPending}
              disabled={!originalUrl}
              onClick={() => save.mutate()}
            >
              <Bookmark className="size-4" aria-hidden />
              <span className="truncate">Salvar</span>
            </Button>
          )}
          <Button
            variant="outline"
            className="px-2"
            onClick={copy}
            disabled={!link}
            aria-label="Copiar link de afiliado"
            title="Copiar link de afiliado"
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          </Button>
          {result.permalink ? (
            <a
              href={result.permalink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir produto"
              title="Abrir produto"
              className="grid size-10 place-items-center rounded-lg border border-line-strong text-muted hover:bg-hover hover:text-ink"
            >
              <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
