import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Package, Save } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Sheet from '../../../components/ui/Sheet.tsx'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { safeImageUrl } from '../../../utils/urlSafety.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// Edição do anúncio salvo no catálogo: título, imagem, preços, link de
// afiliado e disponibilidade, num painel lateral.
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

/** centavos → "1.299,90" (input em reais). */
function centsToInput(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',')
}

/** "1.299,90" | "1299" → centavos (BR: "." milhar, "," decimal). */
function inputToCents(value: string): number | null {
  const text = value.trim().replace(/\s/g, '')
  if (!text) return null
  const parsed = Number(text.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) : null
}

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Disponível' },
  { value: 'INACTIVE', label: 'Indisponível' },
  { value: 'OUT_OF_STOCK', label: 'Sem estoque' },
]

export default function EditProductModal({ product, onClose }: { product: IProduct; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(product.title)
  const [imageUrl, setImageUrl] = useState(product.images[0] ?? '')
  const [currentPrice, setCurrentPrice] = useState(centsToInput(product.currentPrice))
  const [originalPrice, setOriginalPrice] = useState(centsToInput(product.originalPrice))
  const [affiliateUrl, setAffiliateUrl] = useState(product.affiliateUrl ?? '')
  const [status, setStatus] = useState(product.status)

  const image = imageUrl.trim()
  const imageChanged = image !== (product.images[0] ?? '')
  // Só valida quando editada: a imagem salva pode ser data:image (upload).
  const imageInvalid = imageChanged && image !== '' && !isHttpUrl(image)
  const imagePreview = imageInvalid ? undefined : safeImageUrl(image)
  // URL que falhou ao carregar → volta ao ícone (em vez da imagem quebrada).
  const [brokenPreview, setBrokenPreview] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: () =>
      productApi.update(product.productId, {
        title: title.trim(),
        currentPrice: inputToCents(currentPrice),
        originalPrice: inputToCents(originalPrice),
        affiliateUrl: affiliateUrl.trim() ? affiliateUrl.trim() : null,
        status,
        // A imagem editada é a principal (1ª); as demais são mantidas.
        ...(imageChanged ? { images: image ? [image, ...product.images.slice(1)] : product.images.slice(1) } : {}),
        // Edição manual encerra a revisão da oferta (usuário confirmou os dados).
        ...(product.needsReview ? { needsReview: false, reviewReasons: [] } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Anúncio atualizado!')
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const blocked = title.trim().length < 2 || imageInvalid

  return (
    <Sheet open title="Editar anúncio" description={product.title} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="ep-title">
            Título
          </label>
          <InputField id="ep-title" value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>

        <div className="flex items-start gap-3">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas">
            {imagePreview && imagePreview !== brokenPreview ? (
              <img
                src={imagePreview}
                alt=""
                aria-hidden
                className="h-full w-full object-contain"
                onError={() => setBrokenPreview(imagePreview)}
              />
            ) : (
              <Package className="size-8 text-muted/50" aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <InputField
              id="ep-image"
              label="URL da imagem"
              placeholder="https://exemplo.com/imagem.jpg"
              hint="Cole o endereço direto da imagem (no site, clique com o botão direito na foto → “Copiar endereço da imagem”)."
              value={imageUrl}
              error={imageInvalid ? 'URL da imagem inválida — use http:// ou https://' : null}
              onChange={(event) => setImageUrl(event.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="ep-current">
              Preço atual (R$)
            </label>
            <InputField id="ep-current" placeholder="Ex: 129,90" value={currentPrice} onChange={(event) => setCurrentPrice(event.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="ep-original">
              Preço original (R$)
            </label>
            <InputField id="ep-original" placeholder="Ex: 199,90" value={originalPrice} onChange={(event) => setOriginalPrice(event.target.value)} />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="ep-affiliate">
            Link de afiliado
          </label>
          <InputField
            id="ep-affiliate"
            placeholder="Cole o seu link de afiliado (deixe vazio para usar o link original)"
            value={affiliateUrl}
            onChange={(event) => setAffiliateUrl(event.target.value)}
          />
        </div>

        <Select
          label="Disponibilidade"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => setStatus(value as IProduct['status'])}
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={save.isPending} disabled={blocked} onClick={() => save.mutate()}>
            <Save className="size-4" aria-hidden />
            Salvar
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
