import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Save } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import { productApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// Edição do anúncio salvo no catálogo: título, preços, link de afiliado e
// disponibilidade. É o "editar o anúncio" do WebScrapping / Minhas ofertas.
// ============================================================================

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
  const [currentPrice, setCurrentPrice] = useState(centsToInput(product.currentPrice))
  const [originalPrice, setOriginalPrice] = useState(centsToInput(product.originalPrice))
  const [affiliateUrl, setAffiliateUrl] = useState(product.affiliateUrl ?? '')
  const [status, setStatus] = useState(product.status)

  const save = useMutation({
    mutationFn: () =>
      productApi.update(product.productId, {
        title: title.trim(),
        currentPrice: inputToCents(currentPrice),
        originalPrice: inputToCents(originalPrice),
        affiliateUrl: affiliateUrl.trim() ? affiliateUrl.trim() : null,
        status,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Anúncio atualizado!')
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const blocked = title.trim().length < 2

  return (
    <Modal open title="Editar anúncio" description={product.title} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="ep-title">
            Título
          </label>
          <InputField id="ep-title" value={title} onChange={(event) => setTitle(event.target.value)} />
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
          onChange={(event) => setStatus(event.target.value as IProduct['status'])}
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
    </Modal>
  )
}
