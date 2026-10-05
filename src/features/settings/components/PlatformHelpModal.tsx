import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Copy, ExternalLink, Info, Search, ShoppingBag } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { MarketplaceCapability, MarketplaceProductSearchResult } from '../../../types/marketplace.ts'

// ============================================================================
// Modal de ajuda por plataforma: (1) como gerar o link de afiliado e o que o
// usuário precisa configurar; (2) quando a plataforma tem API, uma busca de
// produtos (garimpagem) já com o link de afiliado do usuário.
// ============================================================================

interface PlatformHelpModalProps {
  open: boolean
  onClose: () => void
  name: string
  capability: MarketplaceCapability | undefined
}

const LINK_MODE_LABEL: Record<MarketplaceCapability['linkGeneration'], string> = {
  api: 'Link gerado automaticamente pela API',
  deeplink: 'Link gerado por deeplink de afiliado',
  manual: 'Você gera o link no painel; nós completamos',
}

function SearchResultRow({ result }: { result: MarketplaceProductSearchResult }) {
  const [copied, setCopied] = useState(false)
  const link = result.affiliateUrl ?? result.permalink ?? ''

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

  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2.5">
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
        <Button variant={copied ? 'outline' : 'primary'} onClick={copy} disabled={!link}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copiado' : 'Copiar link'}
        </Button>
      </div>
    </div>
  )
}

export default function PlatformHelpModal({ open, onClose, name, capability }: PlatformHelpModalProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MarketplaceProductSearchResult[]>([])

  const search = useMutation({
    mutationFn: () => marketplaceApi.searchProducts(capability!.marketplace, query.trim(), 1, 20),
    onSuccess: (items) => {
      setResults(items)
      if (items.length === 0) toast.info('Nenhum produto encontrado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const canSearch = capability?.search === 'api'

  function handleClose() {
    setQuery('')
    setResults([])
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
        {capability ? <Badge variant="neutral">{LINK_MODE_LABEL[capability.linkGeneration]}</Badge> : null}

        {canSearch ? (
          <section className="rounded-lg border border-primary/40 bg-primary/5 p-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Search className="size-4 text-primary" aria-hidden />
              Buscar produtos nesta plataforma
            </p>
            {capability && capability.searchCredentials.length > 0 ? (
              <p className="mt-1 text-[11px] text-muted">
                Requer: <strong>{capability.searchCredentials.join(', ')}</strong> (configure no card da plataforma).
              </p>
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
                <SearchResultRow key={`${result.externalProductId ?? 'item'}-${index}`} result={result} />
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
    </Modal>
  )
}
