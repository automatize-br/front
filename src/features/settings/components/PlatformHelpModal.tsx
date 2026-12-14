import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Info, Search, X } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import SendProductModal from '../../products/components/SendProductModal.tsx'
import ProductResultRow from '../../products/components/ProductResultRow.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { EXTENSION_STORE_URL } from '../../../constants/extension.ts'
import { ML_GUIDE_URL, ML_TUTORIAL_VIDEO_URL } from '../../../constants/guides.ts'
import { toApiError } from '../../../services/apiClient.ts'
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
            {capability?.marketplace === 'mercadolivre' ? (
              <div className="mt-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-[11px] leading-relaxed text-ink">
                <p className="font-semibold">Preço do ML: use a extensão</p>
                <p className="mt-0.5 text-muted">
                  A API do Mercado Livre não entrega o preço de anúncio de terceiros. A extensão captura um lote de
                  anúncios por listagem enquanto o navegador estiver aberto.
                </p>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                  <a
                    href={EXTENSION_STORE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    Instalar extensão (Chrome Web Store) ↗
                  </a>
                  <a
                    href="/instalar-extensao.html"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-muted hover:underline"
                  >
                    Como instalar
                  </a>
                  <a
                    href={ML_TUTORIAL_VIDEO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    Tutorial em vídeo: como configurar o Mercado Livre ↗
                  </a>
                  <a
                    href={ML_GUIDE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    Guia completo: das chaves da API até a automação ↗
                  </a>
                </div>
              </div>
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
                <ProductResultRow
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
