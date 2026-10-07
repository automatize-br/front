import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Package, Pencil, Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'

import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { IAdminStoreProduct, IAdminStoreProductInput, IAdminStoreProductPatch } from '../../../types/adminProducts.ts'

const KIND_OPTIONS = ['plan', 'extra', 'unknown']
const KIND_LABELS: Record<string, string> = { plan: 'Plano', extra: 'Extra', unknown: 'Desconhecido' }
const KIND_BADGE: Record<string, 'success' | 'info' | 'neutral'> = { plan: 'success', extra: 'info', unknown: 'neutral' }
const BILLING_OPTIONS = ['monthly', 'yearly']
const BILLING_LABELS: Record<string, string> = { monthly: 'Mensal', yearly: 'Anual' }

interface EditForm {
  name: string
  kind: string
  amountReais: string
  originalPriceReais: string
  discountPercent: string
  billing: string
  checkoutUrl: string
  short: string
  description: string
  coverUrl: string
  extraWhatsappNumbers: string
  planNickname: string
  isSubscription: boolean
}

const EMPTY_FORM: EditForm = {
  name: '',
  kind: 'plan',
  amountReais: '0.00',
  originalPriceReais: '',
  discountPercent: '',
  billing: '',
  checkoutUrl: '',
  short: '',
  description: '',
  coverUrl: '',
  extraWhatsappNumbers: '0',
  planNickname: '',
  isSubscription: false,
}

export default function AdminStoreProductsPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<IAdminStoreProduct | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<EditForm>(EMPTY_FORM)
  const [removing, setRemoving] = useState<IAdminStoreProduct | null>(null)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'store-products'],
    queryFn: adminApi.listStoreProducts,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'store-products'] })
  }

  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const create = useMutation({
    mutationFn: adminApi.createStoreProduct,
    onSuccess: () => {
      invalidate()
      setCreating(false)
      setForm(EMPTY_FORM)
      toast.success('Produto criado.')
    },
    onError,
  })

  const update = useMutation({
    mutationFn: ({ code, patch }: { code: string; patch: IAdminStoreProductPatch }) =>
      adminApi.updateStoreProduct(code, patch),
    onSuccess: () => {
      invalidate()
      setEditing(null)
      toast.success('Produto atualizado.')
    },
    onError,
  })

  const toggle = useMutation({
    mutationFn: adminApi.toggleStoreProduct,
    onSuccess: () => {
      invalidate()
      toast.success('Estado alternado.')
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: adminApi.deleteStoreProduct,
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Produto removido.')
    },
    onError,
  })

  function openCreate() {
    setCreating(true)
    setEditing(null)
    setForm(EMPTY_FORM)
  }

  function openEdit(product: IAdminStoreProduct) {
    setEditing(product)
    setCreating(false)
    setForm({
      name: product.name ?? '',
      kind: product.kind,
      amountReais: (product.amountCents / 100).toFixed(2),
      originalPriceReais: product.originalPriceCents ? (product.originalPriceCents / 100).toFixed(2) : '',
      discountPercent: product.discountPercent ? String(product.discountPercent) : '',
      billing: product.billing ?? '',
      checkoutUrl: product.checkoutUrl ?? '',
      short: product.short ?? '',
      description: product.description ?? '',
      coverUrl: product.coverUrl ?? '',
      extraWhatsappNumbers: String(product.extraWhatsappNumbers),
      planNickname: product.planNickname ?? '',
      isSubscription: product.isSubscription,
    })
  }

  function buildPatch(): IAdminStoreProductInput | IAdminStoreProductPatch {
    const amount = Number(form.amountReais.replace(',', '.'))
    const originalPrice = form.originalPriceReais ? Number(form.originalPriceReais.replace(',', '.')) : null
    const discount = form.discountPercent ? Number(form.discountPercent) : null

    return {
      name: form.name.trim(),
      kind: form.kind as 'plan' | 'extra' | 'unknown',
      amountCents: Number.isFinite(amount) ? Math.round(amount * 100) : 0,
      originalPriceCents: originalPrice !== null ? Math.round(originalPrice * 100) : null,
      discountPercent: discount,
      billing: form.billing || null,
      checkoutUrl: form.checkoutUrl.trim() || null,
      short: form.short.trim() || null,
      description: form.description.trim() || null,
      coverUrl: form.coverUrl.trim() || null,
      extraWhatsappNumbers: Number(form.extraWhatsappNumbers) || 0,
      planNickname: form.planNickname.trim() || null,
      isSubscription: form.isSubscription,
    }
  }

  function handleCreate() {
    create.mutate(buildPatch() as IAdminStoreProductInput)
  }

  function handleUpdate() {
    if (!editing) return
    update.mutate({ code: editing.productCode, patch: buildPatch() as IAdminStoreProductPatch })
  }

  const products = data ?? []

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Produtos da Loja</h2>
          <p className="mt-0.5 text-xs text-muted">
            Gerencie todos os produtos (ativos e inativos). Crie, edite, ative/desative ou remova.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 size-4" aria-hidden />
          Novo produto
        </Button>
      </Card>

      <Card className="p-4">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState icon={Package} title="Não foi possível carregar os produtos" description="Tente novamente em instantes." />
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nenhum produto cadastrado"
            description="Clique em 'Novo produto' para começar."
          />
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-2 pr-4 text-left">Código</th>
                <th className="py-2 pr-4 text-left">Nome</th>
                <th className="py-2 pr-4 text-left">Tipo</th>
                <th className="py-2 pr-4 text-left">Valor</th>
                <th className="py-2 pr-4 text-left">Estado</th>
                <th className="py-2 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.productCode} className={tableRowClass}>
                  <td className={`${tableCellClass} font-mono text-xs text-muted`}>{product.productCode}</td>
                  <td className={tableCellClass}>
                    <div className="flex flex-col">
                      <span className="font-medium text-ink">{product.name ?? '—'}</span>
                      {product.short && <span className="truncate text-[11px] text-muted">{product.short}</span>}
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={KIND_BADGE[product.kind] ?? 'neutral'}>{KIND_LABELS[product.kind] ?? product.kind}</Badge>
                  </td>
                  <td className={tableCellClass}>
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-ink">{formatBRL(product.amountCents)}</span>
                      {product.billing && <span className="text-[11px] text-muted">{BILLING_LABELS[product.billing] ?? product.billing}</span>}
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={product.active ? 'success' : 'danger'}>{product.active ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title={product.active ? 'Desativar' : 'Ativar'}
                        aria-label={`${product.active ? 'Desativar' : 'Ativar'} ${product.productCode}`}
                        className="rounded-lg p-2 hover:bg-hover"
                        onClick={() => toggle.mutate(product.productCode)}
                      >
                        {product.active ? (
                          <ToggleRight className="size-5 text-success" aria-hidden />
                        ) : (
                          <ToggleLeft className="size-5 text-muted" aria-hidden />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Editar"
                        aria-label={`Editar ${product.productCode}`}
                        className="rounded-lg p-2 text-primary hover:bg-info"
                        onClick={() => openEdit(product)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        title="Remover"
                        aria-label={`Remover ${product.productCode}`}
                        className="rounded-lg p-2 text-danger hover:bg-danger/10"
                        onClick={() => setRemoving(product)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* Modal de Criar/Editar */}
      <Modal
        open={editing !== null || creating}
        title={creating ? 'Novo produto' : 'Editar produto'}
        description={editing ? editing.productCode : undefined}
        onClose={() => {
          setEditing(null)
          setCreating(false)
        }}
      >
        <div className="space-y-4">
          <InputField label="Nome *" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="kind" className="mb-1.5 block text-sm font-medium text-ink">Tipo</label>
              <select
                id="kind"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.kind}
                onChange={(event) => setForm({ ...form, kind: event.target.value })}
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option} value={option}>{KIND_LABELS[option]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="billing" className="mb-1.5 block text-sm font-medium text-ink">Cobrança</label>
              <select
                id="billing"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.billing}
                onChange={(event) => setForm({ ...form, billing: event.target.value })}
              >
                <option value="">—</option>
                {BILLING_OPTIONS.map((option) => (
                  <option key={option} value={option}>{BILLING_LABELS[option]}</option>
                ))}
              </select>
            </div>
            <InputField
              label="Valor (R$) *"
              type="number"
              step="0.01"
              min={0}
              value={form.amountReais}
              onChange={(event) => setForm({ ...form, amountReais: event.target.value })}
            />
            <InputField
              label="Preço original (R$)"
              type="number"
              step="0.01"
              min={0}
              value={form.originalPriceReais}
              onChange={(event) => setForm({ ...form, originalPriceReais: event.target.value })}
            />
            <InputField
              label="Desconto (%)"
              type="number"
              min={0}
              max={100}
              value={form.discountPercent}
              onChange={(event) => setForm({ ...form, discountPercent: event.target.value })}
            />
            <InputField
              label="Números extras"
              type="number"
              min={0}
              value={form.extraWhatsappNumbers}
              onChange={(event) => setForm({ ...form, extraWhatsappNumbers: event.target.value })}
            />
            <InputField
              label="Plano concedido"
              placeholder="pro"
              value={form.planNickname}
              onChange={(event) => setForm({ ...form, planNickname: event.target.value })}
            />
            <InputField
              label="Link de checkout"
              placeholder="https://..."
              value={form.checkoutUrl}
              onChange={(event) => setForm({ ...form, checkoutUrl: event.target.value })}
            />
          </div>

          <InputField label="Resumo" value={form.short} onChange={(event) => setForm({ ...form, short: event.target.value })} />
          <InputField
            label="Descrição"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <InputField
            label="Imagem (URL)"
            placeholder="https://..."
            value={form.coverUrl}
            onChange={(event) => setForm({ ...form, coverUrl: event.target.value })}
          />

          <div className="flex items-center gap-2">
            <input
              id="isSubscription"
              type="checkbox"
              checked={form.isSubscription}
              onChange={(event) => setForm({ ...form, isSubscription: event.target.checked })}
              className="h-4 w-4"
            />
            <label htmlFor="isSubscription" className="text-sm text-ink">
              Produto de assinatura da plataforma
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(null)
                setCreating(false)
              }}
            >
              Cancelar
            </Button>
            <Button
              loading={create.isPending || update.isPending}
              onClick={creating ? handleCreate : handleUpdate}
            >
              {creating ? 'Criar' : 'Salvar'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Dialog de confirmação de remoção */}
      <AlertDialog
        open={removing !== null}
        variant="danger"
        loading={remove.isPending}
        title="Remover produto?"
        description={removing ? `${removing.name ?? removing.productCode} · ${removing.productCode}` : undefined}
        confirmLabel="Remover"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove.mutate(removing.productCode)
        }}
      >
        <p className="text-sm text-muted">
          O produto será removido permanentemente. Para apenas ocultá-lo temporariamente, prefira "Desativar".
        </p>
      </AlertDialog>
    </div>
  )
}
