import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Package, Pencil, RefreshCw, Star, Trash2 } from 'lucide-react'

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
import type { IAdminCatalogPatch, IAdminCatalogProduct } from '../../../types/admin.ts'

const KIND_OPTIONS = ['plan', 'extra', 'unknown']
const KIND_LABELS: Record<string, string> = { plan: 'Plano', extra: 'Extra', unknown: 'Desconhecido' }
const KIND_BADGE: Record<string, 'success' | 'info' | 'neutral'> = { plan: 'success', extra: 'info', unknown: 'neutral' }
const BILLING_OPTIONS = ['monthly', 'yearly']
const BILLING_LABELS: Record<string, string> = { monthly: 'Mensal', yearly: 'Anual' }

interface EditForm {
  name: string
  kind: string
  planNickname: string
  amountReais: string
  extraWhatsappNumbers: string
  billing: string
  checkoutUrl: string
  short: string
  description: string
  coverUrl: string
}

const EMPTY_FORM: EditForm = {
  name: '',
  kind: 'plan',
  planNickname: '',
  amountReais: '0.00',
  extraWhatsappNumbers: '0',
  billing: '',
  checkoutUrl: '',
  short: '',
  description: '',
  coverUrl: '',
}

export default function AdminCatalogPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<IAdminCatalogProduct | null>(null)
  const [form, setForm] = useState<EditForm>(EMPTY_FORM)
  const [removing, setRemoving] = useState<IAdminCatalogProduct | null>(null)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'catalog', 'products'],
    queryFn: adminApi.listCatalogProducts,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog'] })
  }
  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const sync = useMutation({
    mutationFn: adminApi.syncCatalog,
    onSuccess: (result) => {
      invalidate()
      toast.success(`Catálogo sincronizado (${result.synced} produto(s)).`)
    },
    onError,
  })

  const update = useMutation({
    mutationFn: ({ code, patch }: { code: string; patch: IAdminCatalogPatch }) =>
      adminApi.updateCatalogProduct(code, patch),
    onSuccess: () => {
      invalidate()
      setEditing(null)
      toast.success('Produto atualizado.')
    },
    onError,
  })

  const setSubscription = useMutation({
    mutationFn: (code: string) => adminApi.setCatalogSubscription(code),
    onSuccess: () => {
      invalidate()
      toast.success('Produto marcado como assinatura da plataforma.')
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (code: string) => adminApi.removeCatalogProduct(code),
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Produto removido.')
    },
    onError,
  })

  function openEdit(product: IAdminCatalogProduct) {
    setEditing(product)
    setForm({
      name: product.name ?? '',
      kind: product.kind,
      planNickname: product.planNickname ?? '',
      amountReais: (product.amountCents / 100).toFixed(2),
      extraWhatsappNumbers: String(product.extraWhatsappNumbers),
      billing: product.billing ?? '',
      checkoutUrl: product.checkoutUrl ?? '',
      short: product.short ?? '',
      description: product.description ?? '',
      coverUrl: product.coverUrl ?? '',
    })
  }

  function saveEdit() {
    if (!editing) return
    const amount = Number(form.amountReais.replace(',', '.'))
    const patch: IAdminCatalogPatch = {
      name: form.name.trim() || null,
      kind: form.kind,
      planNickname: form.planNickname.trim() || null,
      amountCents: Number.isFinite(amount) ? Math.round(amount * 100) : 0,
      extraWhatsappNumbers: Number(form.extraWhatsappNumbers) || 0,
      billing: form.billing || null,
      checkoutUrl: form.checkoutUrl.trim() || null,
      short: form.short.trim() || null,
      description: form.description.trim() || null,
      coverUrl: form.coverUrl.trim() || null,
    }
    update.mutate({ code: editing.productCode, patch })
  }

  const products = data ?? []

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Catálogo de planos/produtos</h2>
          <p className="mt-0.5 text-xs text-muted">
            Sincronize com a PerfectPay e controle manualmente (o que for editado aqui não é sobrescrito pela sincronização).
          </p>
        </div>
        <Button loading={sync.isPending} onClick={() => sync.mutate()}>
          <RefreshCw className="mr-1.5 size-4" aria-hidden />
          Sincronizar catálogo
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
          <EmptyState icon={Package} title="Não foi possível carregar o catálogo" description="Tente novamente em instantes." />
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nenhum produto no catálogo"
            description="Use 'Sincronizar catálogo' para importar os produtos da PerfectPay."
          />
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-2 pr-4 text-left">Código</th>
                <th className="py-2 pr-4 text-left">Nome</th>
                <th className="py-2 pr-4 text-left">Tipo</th>
                <th className="py-2 pr-4 text-left">Plano</th>
                <th className="py-2 pr-4 text-left">Valor</th>
                <th className="py-2 pr-4 text-left">Estado</th>
                <th className="py-2 pr-4 text-left">Assinatura</th>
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
                      <span className="truncate text-[11px] text-muted" title={product.checkoutUrl ?? undefined}>
                        {product.checkoutUrl ?? 'sem link de checkout'}
                      </span>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={KIND_BADGE[product.kind] ?? 'neutral'}>{KIND_LABELS[product.kind] ?? product.kind}</Badge>
                  </td>
                  <td className={tableCellClass}><span className="text-xs text-muted">{product.planNickname ?? '—'}</span></td>
                  <td className={tableCellClass}><span className="text-sm text-ink">{formatBRL(product.amountCents)}</span></td>
                  <td className={tableCellClass}>
                    <Badge variant={product.active ? 'success' : 'danger'}>{product.active ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td className={tableCellClass}>
                    {product.isSubscription ? (
                      <Badge variant="success">
                        <Star className="size-3" aria-hidden /> assinatura
                      </Badge>
                    ) : (
                      <Button
                        variant="outline"
                        size="md"
                        loading={setSubscription.isPending}
                        onClick={() => setSubscription.mutate(product.productCode)}
                      >
                        Marcar
                      </Button>
                    )}
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title="Editar"
                        aria-label={`Editar ${product.productCode}`}
                        className="rounded-lg p-2 text-primary hover:bg-info"
                        onClick={() => openEdit(product)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <Button
                        variant="outline"
                        size="md"
                        loading={update.isPending}
                        onClick={() => update.mutate({ code: product.productCode, patch: { active: !product.active } })}
                      >
                        {product.active ? 'Desativar' : 'Ativar'}
                      </Button>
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

      <Modal
        open={editing !== null}
        title="Editar produto"
        description={editing ? editing.productCode : undefined}
        onClose={() => setEditing(null)}
      >
        <div className="space-y-4">
          <InputField label="Nome" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="catalog-kind" className="mb-1.5 block text-sm font-medium text-ink">Tipo</label>
              <select
                id="catalog-kind"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.kind}
                onChange={(event) => setForm({ ...form, kind: event.target.value })}
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option} value={option}>{KIND_LABELS[option]}</option>
                ))}
              </select>
            </div>
            <InputField
              label="Plano concedido"
              placeholder="pro"
              value={form.planNickname}
              onChange={(event) => setForm({ ...form, planNickname: event.target.value })}
            />
            <InputField
              label="Valor (R$)"
              type="number"
              step="0.01"
              min={0}
              value={form.amountReais}
              onChange={(event) => setForm({ ...form, amountReais: event.target.value })}
            />
            <InputField
              label="Números extras"
              type="number"
              min={0}
              value={form.extraWhatsappNumbers}
              onChange={(event) => setForm({ ...form, extraWhatsappNumbers: event.target.value })}
            />
            <div>
              <label htmlFor="catalog-billing" className="mb-1.5 block text-sm font-medium text-ink">Cobrança</label>
              <select
                id="catalog-billing"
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
              label="Link de checkout"
              placeholder="https://..."
              value={form.checkoutUrl}
              onChange={(event) => setForm({ ...form, checkoutUrl: event.target.value })}
            />
          </div>

          <InputField label="Resumo" value={form.short} onChange={(event) => setForm({ ...form, short: event.target.value })} />
          <InputField
            label="Imagem (URL)"
            placeholder="https://..."
            value={form.coverUrl}
            onChange={(event) => setForm({ ...form, coverUrl: event.target.value })}
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button loading={update.isPending} onClick={saveEdit}>Salvar</Button>
          </div>
        </div>
      </Modal>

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
          O produto sai do catálogo (não aparece mais na Loja). Para apenas ocultá-lo temporariamente, prefira "Desativar".
        </p>
      </AlertDialog>
    </div>
  )
}
