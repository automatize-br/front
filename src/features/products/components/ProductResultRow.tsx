import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Copy, ExternalLink, Save, Send, ShoppingBag } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { commissionLabel, commissionValueOf } from '../../offers/components/commission.ts'
import { PRODUCT_CATEGORY_LABELS } from '../../../types/marketplace.ts'
import type { MarketplaceProductSearchResult } from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// Resultado de BUSCA de produto (anúncio): copiar link de afiliado, salvar no
// catálogo e enviar para grupos. Compartilhado entre a busca de Plataformas
// (Ajuda) e a página Destaques.
// ============================================================================

export default function ProductResultRow({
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
        // Título vazio deixa o backend enriquecer com o nome real do produto.
        title: result.title ?? '',
        originalUrl,
        externalProductId: result.externalProductId,
        images: result.image ? [result.image] : [],
        currentPrice: result.price,
        originalPrice: result.originalPrice,
        commissionPercent:
          result.commissionRate != null ? Math.min(100, Math.max(0, result.commissionRate)) : null,
        affiliateUrl: result.affiliateUrl,
        // Salva já na biblioteca ("Minhas ofertas"), pronto para disparar nos grupos.
        favorite: true,
      }),
    onSuccess: async (product) => {
      // O dedupe por URL pode devolver um produto JÁ existente sem favorito →
      // garante que ele caia em "Minhas ofertas".
      let view = product
      if (!product.favorite) {
        try {
          view = await productApi.update(product.productId, { favorite: true })
        } catch {
          // mantém o salvo (o envio imediato continua funcionando)
        }
      }
      setSaved(view)
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Produto salvo! Já pode enviar aos grupos.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <div role="listitem" className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4">
      {result.image ? (
        <img src={result.image} alt="" aria-hidden className="size-24 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid size-24 shrink-0 place-items-center rounded-lg bg-hover text-muted">
          <ShoppingBag className="size-9" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-base font-semibold text-ink">{result.title ?? 'Produto'}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {result.price !== null ? (
            <>
              <span className="text-lg font-bold text-ink">{formatBRL(result.price)}</span>
              {result.originalPrice ? (
                <span className="text-sm text-muted line-through">{formatBRL(result.originalPrice)}</span>
              ) : null}
            </>
          ) : (
            <span className="text-sm font-medium text-muted">Preço não informado</span>
          )}
          {result.categoryReview ? (
            <Badge variant="neutral">categoria a revisar</Badge>
          ) : result.categories?.[0] ? (
            <Badge variant="info">{PRODUCT_CATEGORY_LABELS[result.categories[0]] ?? result.categories[0]}</Badge>
          ) : null}
          {/* Comissão por venda: tela INTERNA (DEC-010). O R$ é estimado sobre o
              preço quando a plataforma manda só o percentual (Shopee). */}
          {result.commissionRate !== null && result.commissionRate !== undefined ? (
            <span
              className="whitespace-nowrap rounded-md bg-success/10 px-1.5 py-0.5 text-[11px] font-bold text-success"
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
              className="whitespace-nowrap rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-bold text-warning"
              title="A plataforma não informou a comissão deste produto. O link de afiliado continua funcionando, mas o retorno por venda é desconhecido."
            >
              Comissão não informada
            </span>
          )}
          {result.affiliateUrl ? null : <Badge variant="warning">sem afiliado</Badge>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {result.permalink ? (
          <a
            href={result.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-11 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
            aria-label="Abrir produto"
          >
            <ExternalLink className="size-5" aria-hidden />
          </a>
        ) : null}
        <Button
          variant="outline"
          onClick={copy}
          disabled={!link}
          aria-label="Copiar link de afiliado"
          title="Copiar link de afiliado"
        >
          {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
        </Button>
        {saved ? (
          <>
            <Button variant="outline" disabled aria-label="Produto já salvo" title="Produto já salvo">
              <Check className="size-5 text-success" aria-hidden />
            </Button>
            <Button variant="primary" onClick={() => onSend(saved)} title="Enviar para grupo">
              <Send className="size-5" aria-hidden />
              Enviar
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            loading={save.isPending}
            disabled={!originalUrl}
            onClick={() => save.mutate()}
            title="Salvar como produto"
          >
            <Save className="size-5" aria-hidden />
            Salvar
          </Button>
        )}
      </div>
    </div>
  )
}
