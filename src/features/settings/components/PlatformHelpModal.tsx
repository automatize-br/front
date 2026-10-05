import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Copy, ExternalLink, Info, Save, Search, Send, ShoppingBag, X } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import SendProductModal from '../../products/components/SendProductModal.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import type {
  AutomationLevel,
  IMarketplaceAccountView,
  MarketplaceCapability,
  MarketplaceProductSearchResult,
} from '../../../types/marketplace.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// Modal de ajuda por plataforma: (1) como gerar o link de afiliado e o que o
// usuário precisa configurar; (2) quando a plataforma tem API, uma busca de
// produtos (garimpagem) já com o link de afiliado — com "Salvar produto" e
// "Enviar para grupo" (reaproveita products + SendProductModal).
// ============================================================================

interface PlatformHelpModalProps {
  open: boolean
  onClose: () => void
  name: string
  capability: MarketplaceCapability | undefined
  account: IMarketplaceAccountView | undefined
}

const AUTOMATION_BADGE: Record<AutomationLevel, { label: string; variant: 'success' | 'warning' | 'neutral' }> = {
  full: { label: 'Automático — busca + link', variant: 'success' },
  partial: { label: 'Semi — link automático', variant: 'warning' },
  manual: { label: 'Manual — você gera o link', variant: 'neutral' },
}

function isConfigured(account: IMarketplaceAccountView | undefined, field: string): boolean {
  const value = account?.credentials?.[field]
  if (value === undefined || value === null) return false
  if (Array.isArray(value)) return value.length > 0
  return String(value).trim().length > 0
}

function SearchResultRow({
  result,
  onSend,
}: {
  result: MarketplaceProductSearchResult
  onSend: (product: IProduct) => void
}) {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState<IProduct | null>(null)
  const link = result.affiliateUrl ?? result.permalink ?? ''
  // originalUrl NUNCA é a URL de afiliado (só o permalink canônico do produto).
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
      }),
    onSuccess: (product) => {
      setSaved(product)
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Produto salvo! Já pode enviar aos grupos.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <div role="listitem" className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2.5">
      {result.image ? (
        <img src={result.image} alt="" aria-hidden className="size-12 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-hover text-muted">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium text-ink">{result.title ?? 'Produto'}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-ink">{formatBRL(result.price)}</span>
          {result.originalPrice ? (
            <span className="text-xs text-muted line-through">{formatBRL(result.originalPrice)}</span>
          ) : null}
          {result.commissionRate ? (
            <Badge variant="success">{result.commissionRate.toFixed(1)}% comissão</Badge>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {result.permalink ? (
          <a
            href={result.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
            aria-label="Abrir produto"
          >
            <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : null}
        <Button
          variant="outline"
          onClick={copy}
          disabled={!link}
          aria-label="Copiar link de afiliado"
          title="Copiar link de afiliado"
        >
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        </Button>
        {saved ? (
          <>
            <Button variant="outline" disabled aria-label="Produto já salvo" title="Produto já salvo">
              <Check className="size-4 text-success" aria-hidden />
            </Button>
            <Button variant="primary" onClick={() => onSend(saved)} title="Enviar para grupo">
              <Send className="size-4" aria-hidden />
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
            <Save className="size-4" aria-hidden />
            Salvar
          </Button>
        )}
      </div>
    </div>
  )
}

export default function PlatformHelpModal({ open, onClose, name, capability, account }: PlatformHelpModalProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])
  const [sendProduct, setSendProduct] = useState<IProduct | null>(null)

  const search = useMutation({
    mutationFn: () => marketplaceApi.searchProducts(capability!.marketplace, query.trim(), 1, 20),
    onSuccess: (items) => {
      setResults(items)
      if (items.length === 0) toast.info('Nenhum produto encontrado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const canSearch = capability?.search === 'api'
  const automationBadge = capability ? AUTOMATION_BADGE[capability.automation] ?? AUTOMATION_BADGE.manual : null

  function handleClose() {
    setQuery('')
    setResults([])
    setSendProduct(null)
    onClose()
  }

  return (
    <Modal
      open={open}
      title={`Ajuda — ${name}`}
      description="Como geramos seu link de afiliado e o que você precisa configurar."
      onClose={handleClose}
    >
      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        {automationBadge ? <Badge variant={automationBadge.variant}>{automationBadge.label}</Badge> : null}

        {canSearch ? (
          <section className="rounded-lg border border-primary/40 bg-primary/5 p-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Search className="size-4 text-primary" aria-hidden />
              Buscar produtos nesta plataforma
            </p>
            {capability && capability.searchCredentials.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {capability.searchCredentials.map((credential) => {
                  const ready = isConfigured(account, credential.field)
                  return (
                    <li key={credential.field} className="flex items-center gap-1.5 text-[11px]">
                      {ready ? (
                        <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                      ) : (
                        <X className="size-3.5 shrink-0 text-muted" aria-hidden />
                      )}
                      <span className={ready ? 'text-ink' : 'text-muted'}>
                        {credential.label}
                        {ready ? '' : ' — configure no card'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : null}
            <div className="mt-2 flex gap-2">
              <InputField
                aria-label="Buscar produtos"
                placeholder="Ex: fone de ouvido"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && query.trim().length >= 2) search.mutate()
                }}
              />
              <Button
                loading={search.isPending}
                disabled={query.trim().length < 2}
                onClick={() => search.mutate()}
              >
                Buscar
              </Button>
            </div>
            <div role="list" aria-live="polite" className="mt-3 space-y-2">
              {results.map((result, index) => (
                <SearchResultRow
                  key={`${result.externalProductId ?? 'item'}-${index}`}
                  result={result}
                  onSend={setSendProduct}
                />
              ))}
            </div>
          </section>
        ) : (
          <div className="flex items-start gap-2 rounded-lg bg-info px-3.5 py-2.5 text-xs text-ink">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              Esta plataforma <strong>não permite buscar produtos aqui</strong> (sem API de afiliados). Você gera o
              link no painel dela e nós completamos com a sua afiliação.
            </p>
          </div>
        )}

        {capability && capability.getLinkSteps.length > 0 ? (
          <section>
            <h3 className="text-sm font-bold text-ink">Como gerar seu link</h3>
            <ol className="mt-2 space-y-2">
              {capability.getLinkSteps.map((step, index) => (
                <li key={index} className="flex gap-2 text-sm text-ink">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <span className="min-w-0">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {capability?.notes && capability.notes.length > 0 ? (
          <section className="space-y-1.5">
            {capability.notes.map((note, index) => (
              <p key={index} className="flex items-start gap-2 text-[11px] text-muted">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {note}
              </p>
            ))}
          </section>
        ) : null}
      </div>

      {sendProduct ? <SendProductModal product={sendProduct} onClose={() => setSendProduct(null)} /> : null}
    </Modal>
  )
}
