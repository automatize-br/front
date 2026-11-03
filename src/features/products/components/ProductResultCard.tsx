import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bookmark, Check, Copy, ExternalLink, Send, ShoppingBag } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import MarketplaceLogo from './MarketplaceLogo.tsx'
import { saveProduct } from '../productSaveInput.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { commissionLabel, commissionValueOf } from '../../offers/components/commission.ts'
import { MARKETPLACE_LABELS, PRODUCT_CATEGORY_LABELS } from '../../../types/marketplace.ts'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

export default function ProductResultCard({
  result,
  onSend,
  selected = false,
  onSelectedChange,
  savedProduct,
}: {
  result: MarketplaceProductSearchResult
  onSend: (product: IProduct) => void
  selected?: boolean
  onSelectedChange?: (selected: boolean) => void
  savedProduct?: IProduct | null
}) {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState<IProduct | null>(null)
  const current = saved ?? savedProduct ?? null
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
    mutationFn: () => saveProduct(result),
    onSuccess: (product) => {
      setSaved(product)
      onSelectedChange?.(false)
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
    <div
      role="listitem"
      className={`flex flex-col overflow-hidden rounded-xl border border-line bg-surface ${selected && !current ? 'ring-2 ring-primary' : ''}`}
    >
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
        {onSelectedChange && !current ? (
          <button
            type="button"
            aria-pressed={selected}
            aria-label="Selecionar oferta"
            className="absolute right-2 top-2 rounded-md bg-surface/90 p-0.5"
            onClick={() => onSelectedChange(!selected)}
          >
            <span
              aria-hidden
              className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                selected ? 'border-primary bg-primary text-white' : 'border-line-strong'
              }`}
            >
              {selected ? <Check className="size-3.5" /> : null}
            </span>
          </button>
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
          {/* Comissão por venda: quando a plataforma informa (Shopee) mostra % e
              o R$ estimado sobre o preço. Quando NÃO informa, avisamos — o
              afiliado precisa saber antes de gastar disparo num produto cujo
              retorno é desconhecido. Nunca afirmamos "sem comissão": ausência
              de dado não prova retorno zero (o link continua valendo). */}
          {result.commissionRate !== null && result.commissionRate !== undefined ? (
            <span
              className="whitespace-nowrap text-right text-[11px] font-semibold text-success"
              title="Comissão por venda informada pela plataforma"
            >
              Comissão{' '}
              {commissionLabel({
                commissionPercent: result.commissionRate,
                commissionValue: commissionValueOf(result.price, result.commissionRate),
              })}
            </span>
          ) : (
            <span
              className="whitespace-nowrap text-right text-[11px] font-semibold text-warning"
              title="A plataforma não informou a comissão deste produto. O link de afiliado continua funcionando, mas o retorno por venda é desconhecido."
            >
              Comissão não informada
            </span>
          )}
        </div>

        <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-2 pt-1">
          {current ? (
            <Button className="min-w-0 px-2" onClick={() => onSend(current)}>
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
