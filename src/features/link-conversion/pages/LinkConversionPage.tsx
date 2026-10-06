import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Copy, Link2, PackagePlus, ScrollText } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { linkConversionApi, marketplaceApi } from '../../../services/marketplaceApi.ts'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { IAffiliateLink } from '../../../types/marketplace.ts'

// ============================================================================
// Conversão de Link — cola a URL do produto → recebe a URL de afiliado.
// Ações: copiar, salvar como produto, histórico de conversões.
// ============================================================================

// Valida http/https (o backend não valida a URL da imagem; evitamos erro silencioso).
function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/** Host mudou (indício de que o link colado era curto/de outra loja). */
function hostChanged(a: string, b: string): boolean {
  try {
    return new URL(a).hostname.toLowerCase() !== new URL(b).hostname.toLowerCase()
  } catch {
    return false
  }
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success('Link copiado!')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-primary"
      aria-label="Copiar link"
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </button>
  )
}

function ResultCard({ result }: { result: IAffiliateLink }) {
  const queryClient = useQueryClient()
  const [imageUrl, setImageUrl] = useState('')
  const [shortUrl, setShortUrl] = useState('')

  const shorten = useMutation({
    mutationFn: () => linkConversionApi.shorten(result.originalUrl),
    onSuccess: (data) => {
      setShortUrl(data.shortUrl)
      toast.success('Link curto gerado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const saveProduct = useMutation({
    mutationFn: () => {
      const image = imageUrl.trim()
      if (image && !isHttpUrl(image)) {
        throw new Error('URL da imagem inválida — use http:// ou https://')
      }
      return productApi.create({
        marketplace: result.marketplace,
        // Título vazio de propósito: o backend busca o NOME REAL do produto
        // (enriquecimento por og). Se falhar, ele usa um rótulo de fallback.
        title: '',
        originalUrl: result.originalUrl,
        affiliateUrl: result.affiliateUrl,
        ...(result.externalProductId ? { externalProductId: result.externalProductId } : {}),
        ...(image ? { images: [image] } : {}),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Produto salvo no catálogo!')
      setImageUrl('')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <Card className="border border-success/30 bg-success/5 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-ink">Link convertido</h2>
        <Badge variant="info">{MARKETPLACE_LABELS[result.marketplace]}</Badge>
      </div>

      <dl className="space-y-2.5 text-sm">
        <div>
          <dt className="text-xs font-medium text-muted">URL original</dt>
          <dd className="mt-0.5 flex items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-ink">{result.originalUrl}</span>
            <CopyButton value={result.originalUrl} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted">URL de afiliado</dt>
          <dd className="mt-0.5 flex items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate font-semibold text-success">{result.affiliateUrl}</span>
            <CopyButton value={result.affiliateUrl} />
          </dd>
        </div>
        {shortUrl ? (
          <div>
            <dt className="text-xs font-medium text-muted">Link curto</dt>
            <dd className="mt-0.5 flex items-center gap-1.5">
              <span className="min-w-0 flex-1 truncate font-semibold text-primary">{shortUrl}</span>
              <CopyButton value={shortUrl} />
            </dd>
          </div>
        ) : null}
        <div className="flex gap-6">
          {result.externalProductId && (
            <div>
              <dt className="text-xs font-medium text-muted">ID do produto</dt>
              <dd className="mt-0.5 text-ink">{result.externalProductId}</dd>
            </div>
          )}
          {result.trackingId && (
            <div>
              <dt className="text-xs font-medium text-muted">Tracking</dt>
              <dd className="mt-0.5 text-ink">{result.trackingId}</dd>
            </div>
          )}
        </div>
      </dl>

      <div className="mt-4 rounded-lg border border-line bg-canvas p-3">
        <InputField
          label="Imagem do produto (opcional)"
          placeholder="https://exemplo.com/imagem.jpg"
          hint="Deixe em branco para enviar só o link — o WhatsApp mostra a prévia automática. Para a foto do produto aparecer no disparo, cole aqui o endereço direto da imagem (no site, clique com o botão direito na foto → “Copiar endereço da imagem”)."
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button loading={saveProduct.isPending} onClick={() => saveProduct.mutate()}>
          <PackagePlus className="size-4" aria-hidden />
          Salvar produto
        </Button>
        <Button variant="outline" loading={shorten.isPending} onClick={() => shorten.mutate()} disabled={Boolean(shortUrl)}>
          <Link2 className="size-4" aria-hidden />
          {shortUrl ? 'Link curto gerado' : 'Gerar link curto'}
        </Button>
        <Button variant="outline" disabled title="Disponível na Fase 4 (mensagens)">
          Criar mensagem
        </Button>
      </div>
    </Card>
  )
}

export default function LinkConversionPage() {
  const [url, setUrl] = useState('')
  const [result, setResult] = useState<IAffiliateLink | null>(null)
  // Guarda o link colado para avisar quando ele foi EXPANDIDO (link curto)
  const [pasted, setPasted] = useState('')

  const { data: accounts } = useQuery({
    queryKey: ['platforms'],
    queryFn: marketplaceApi.listAccounts,
  })
  const { data: history } = useQuery({
    queryKey: ['link-history'],
    queryFn: () => linkConversionApi.history(1, 8),
  })

  const convert = useMutation({
    mutationFn: () => linkConversionApi.convert(url),
    onSuccess: (link) => {
      setResult(link)
      setPasted(url.trim())
      setUrl('')
      toast.success('Link convertido!')
    },
    onError: (error) => {
      setResult(null)
      toast.error(toApiError(error).message)
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!url.trim()) {
      toast.error('Cole o link do produto primeiro')
      return
    }
    convert.mutate()
  }

  const connectedCount = (accounts ?? []).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Conversão de Link</h1>
        <p className="mt-1 text-sm text-muted">
          Cole o link de um produto suportado e receba sua URL de afiliado pronta para publicar.
        </p>
      </div>

      {connectedCount === 0 && (
        <Card className="flex items-start gap-3 border border-warning/30 bg-warning/10 p-4">
          <Link2 className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <p className="text-sm text-ink">
            Você ainda não conectou nenhuma plataforma. Configure em{' '}
            <a href="/settings/platforms" className="font-semibold text-primary hover:underline">
              Configurações → Plataformas
            </a>{' '}
            para converter links.
          </p>
        </Card>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <InputField
              label="Link do produto"
              placeholder="https://shopee.com.br/... | amazon.com.br/... | mercadolivre.com.br/..."
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              icon={<Link2 className="size-4" aria-hidden />}
            />
          </div>
          <Button type="submit" size="lg" loading={convert.isPending} className="shrink-0">
            {convert.isPending ? 'Convertendo...' : 'Converter Link'}
          </Button>
        </form>
      </Card>

      {result && (
        <div className="space-y-2">
          {pasted && hostChanged(pasted, result.originalUrl) ? (
            <Card className="flex items-start gap-2 border border-primary/30 bg-primary/5 p-3 text-xs text-ink">
              <Link2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>
                Link curto <strong>analisado</strong> e expandido para o produto:{' '}
                <span className="break-all text-muted">{result.originalUrl}</span>
              </span>
            </Card>
          ) : null}
          <ResultCard key={result.affiliateUrl} result={result} />
        </div>
      )}

      {history && history.items.length > 0 && (
        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <ScrollText className="size-4 text-muted" aria-hidden />
            <h2 className="text-sm font-bold text-ink">Conversões recentes</h2>
          </div>
          <ul className="divide-y divide-line">
            {history.items.map((item) => (
              <li key={item.affiliateLinkId} className="flex items-center gap-2 py-2.5">
                <Badge variant="neutral">{MARKETPLACE_LABELS[item.marketplace]}</Badge>
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{item.affiliateUrl}</span>
                <CopyButton value={item.affiliateUrl} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
