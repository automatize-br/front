import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Pencil, Star, Plus, Trash2, Link as LinkIcon } from 'lucide-react'

import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { planApi } from '../../../services/planApi.ts'
import { checkoutLinkApi, type ICheckoutLink } from '../../../services/checkoutLinkApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { PLAN_LABELS } from '../../../types/plan.ts'
import type { IPlan, IPlanLimits, IPlanUpdatePayload } from '../../../types/plan.ts'

// Recursos (limites) que o PLANO concede ao usuário.
const LIMIT_FIELDS: { key: keyof IPlanLimits; label: string }[] = [
  { key: 'segments', label: 'Segmentos' },
  { key: 'whatsappConnections', label: 'Conexões WhatsApp' },
  { key: 'telegramConnections', label: 'Conexões Telegram' },
  { key: 'automations', label: 'Automações' },
  { key: 'sendingGroups', label: 'Grupos de envio' },
  { key: 'monitoringGroups', label: 'Grupos monitorados' },
  { key: 'aiMessagesPerDay', label: 'Mensagens aprimoradas/dia' },
  { key: 'dailyPerGroup', label: 'Envios por grupo/dia (anti-spam)' },
  { key: 'messagesPerHour', label: 'Envios por hora (anti-spam)' },
]

interface EditForm {
  name: string
  description: string
  priceReais: string
  interval: 'month' | 'year'
  checkoutUrl: string
  highlight: boolean
  limits: Record<keyof IPlanLimits, string>
  featuresText: string
}

const EMPTY_LIMITS: Record<keyof IPlanLimits, string> = {
  segments: '0',
  whatsappConnections: '0',
  telegramConnections: '0',
  automations: '0',
  sendingGroups: '0',
  monitoringGroups: '0',
  aiMessagesPerDay: '0',
  dailyPerGroup: '0',
  messagesPerHour: '0',
}

const EMPTY_FORM: EditForm = {
  name: '',
  description: '',
  priceReais: '0.00',
  interval: 'month',
  checkoutUrl: '',
  highlight: false,
  limits: { ...EMPTY_LIMITS },
  featuresText: '',
}

export default function AdminPlansPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<IPlan | null>(null)
  const [form, setForm] = useState<EditForm>(EMPTY_FORM)
  const [checkoutLinkForm, setCheckoutLinkForm] = useState({ productCode: '', planCode: '' })

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: planApi.getAllPlans,
  })

  const { data: checkoutLinks, refetch: refetchLinks } = useQuery({
    queryKey: ['admin', 'checkout-links'],
    queryFn: checkoutLinkApi.list,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
  }

  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const update = useMutation({
    mutationFn: ({ planId, patch }: { planId: string; patch: IPlanUpdatePayload }) => planApi.updatePlan(planId, patch),
    onSuccess: () => {
      invalidate()
      setEditing(null)
      toast.success('Plano atualizado.')
    },
    onError,
  })

  const setSubscription = useMutation({
    mutationFn: (planId: string) => planApi.setPlanSubscription(planId),
    onSuccess: () => {
      invalidate()
      toast.success('Plano definido como assinatura da plataforma (os demais foram desativados).')
    },
    onError,
  })

  const createLink = useMutation({
    mutationFn: (data: { productCode: string; planCode?: string | null }) =>
      checkoutLinkApi.create({ ...data, planId: editing!.planId } as any),
    onSuccess: () => {
      refetchLinks()
      toast.success('Link de checkout adicionado')
      setCheckoutLinkForm({ productCode: '', planCode: '' })
    },
    onError,
  })

  const removeLink = useMutation({
    mutationFn: (id: string) => checkoutLinkApi.remove(id),
    onSuccess: () => {
      refetchLinks()
      toast.success('Link removido')
    },
    onError,
  })

  function openEdit(plan: IPlan) {
    setEditing(plan)
    setForm({
      name: plan.name,
      description: plan.description ?? '',
      priceReais: (plan.priceCents / 100).toFixed(2),
      interval: plan.interval,
      checkoutUrl: plan.checkoutUrl ?? '',
      highlight: plan.highlight,
      limits: {
        segments: String(plan.limits.segments),
        whatsappConnections: String(plan.limits.whatsappConnections),
        telegramConnections: String(plan.limits.telegramConnections),
        automations: String(plan.limits.automations),
        sendingGroups: String(plan.limits.sendingGroups),
        monitoringGroups: String(plan.limits.monitoringGroups),
        aiMessagesPerDay: String(plan.limits.aiMessagesPerDay),
        dailyPerGroup: String(plan.limits.dailyPerGroup ?? 0),
        messagesPerHour: String(plan.limits.messagesPerHour ?? 0),
      },
      featuresText: plan.features.join('\n'),
    })
  }

  function saveEdit() {
    if (!editing) return
    const price = Number(form.priceReais.replace(',', '.'))
    const limits = Object.fromEntries(
      LIMIT_FIELDS.map(({ key }) => [key, Math.max(0, Math.round(Number(form.limits[key]) || 0))]),
    ) as unknown as IPlanLimits
    const features = form.featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const patch: IPlanUpdatePayload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      priceCents: Number.isFinite(price) ? Math.round(price * 100) : 0,
      interval: form.interval,
      checkoutUrl: form.checkoutUrl.trim() || null,
      highlight: form.highlight,
      limits,
      features,
    }
    update.mutate({ planId: editing.planId, patch })
  }

  const plans = data ?? []

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Planos</h2>
          <p className="mt-0.5 text-xs text-muted">
            Os planos são gerenciados manualmente. Edite cada plano para definir o <strong>link de checkout</strong> da assinatura.
          </p>
        </div>
      </Card>

      <Card className="p-4">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState icon={Star} title="Não foi possível carregar os planos" description="Tente novamente em instantes." />
        ) : plans.length === 0 ? (
          <EmptyState icon={Star} title="Nenhum plano cadastrado" />
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-2 pr-4 text-left">Plano</th>
                <th className="py-2 pr-4 text-left">Apelido</th>
                <th className="py-2 pr-4 text-left">Valor</th>
                <th className="py-2 pr-4 text-left">Intervalo</th>
                <th className="py-2 pr-4 text-left">Recursos</th>
                <th className="py-2 pr-4 text-left">Estado</th>
                <th className="py-2 pr-4 text-left">Assinatura</th>
                <th className="py-2 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
              <tr key={plan.planId} className={tableRowClass}>
                <td className={tableCellClass}>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">{plan.name}</span>
                      {plan.highlight && <Badge variant="info">destaque</Badge>}
                      {plan.nickname === 'assinatura' && checkoutLinks && (
                        <Badge variant="success">{checkoutLinks.length} link(s)</Badge>
                      )}
                    </div>
                    <span
                      className={`truncate text-[11px] ${plan.checkoutUrl ? 'text-muted' : 'text-warning'}`}
                      title={plan.checkoutUrl ?? undefined}
                    >
                      {plan.checkoutUrl ?? 'sem link de checkout'}
                    </span>
                  </div>
                </td>
                  <td className={`${tableCellClass} text-xs text-muted`}>{PLAN_LABELS[plan.nickname] ?? plan.nickname}</td>
                  <td className={tableCellClass}>{formatBRL(plan.priceCents)}</td>
                  <td className={tableCellClass}>
                    <span className="text-xs text-muted">{plan.interval === 'year' ? 'Anual' : 'Mensal'}</span>
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-xs text-muted">
                      {plan.limits.whatsappConnections} zap · {plan.limits.sendingGroups} envios · {plan.limits.monitoringGroups} monit.
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={plan.active ? 'success' : 'danger'}>{plan.active ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td className={tableCellClass}>
                    {plan.isSubscription ? (
                      <Badge variant="success">
                        <Star className="size-3" aria-hidden /> assinatura
                      </Badge>
                    ) : (
                      <Button
                        variant="outline"
                        size="md"
                        loading={setSubscription.isPending}
                        onClick={() => setSubscription.mutate(plan.planId)}
                      >
                        Tornar assinatura
                      </Button>
                    )}
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title="Editar"
                        aria-label={`Editar ${plan.name}`}
                        className="rounded-lg p-2 text-primary hover:bg-info"
                        onClick={() => openEdit(plan)}
                      >
                        <Pencil className="size-4" aria-hidden />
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
        title="Editar plano"
        description={editing ? PLAN_LABELS[editing.nickname] ?? editing.nickname : undefined}
        onClose={() => setEditing(null)}
        className="max-h-[85vh] overflow-y-auto"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Nome" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <InputField
              label="Valor (R$)"
              type="number"
              step="0.01"
              min={0}
              value={form.priceReais}
              onChange={(event) => setForm({ ...form, priceReais: event.target.value })}
            />
            <div>
              <label htmlFor="plan-interval" className="mb-1.5 block text-sm font-medium text-ink">Intervalo</label>
              <select
                id="plan-interval"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.interval}
                onChange={(event) => setForm({ ...form, interval: event.target.value as 'month' | 'year' })}
              >
                <option value="month">Mensal</option>
                <option value="year">Anual</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <Toggle checked={form.highlight} onChange={(checked) => setForm({ ...form, highlight: checked })} label="Destacar plano" />
                Destacar
              </label>
            </div>
          </div>

          <InputField label="Descrição" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />

          <InputField
            label="Link de checkout (plano de assinatura)"
            placeholder="https://go.perfectpay.com.br/..."
            value={form.checkoutUrl}
            onChange={(event) => setForm({ ...form, checkoutUrl: event.target.value })}
            hint="Usado no cadastro/login quando este é o plano de assinatura."
          />

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Recursos (limites do plano)</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {LIMIT_FIELDS.map(({ key, label }) => (
                <InputField
                  key={key}
                  label={label}
                  type="number"
                  min={0}
                  value={form.limits[key]}
                  onChange={(event) => setForm({ ...form, limits: { ...form.limits, [key]: event.target.value } })}
                />
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="plan-features" className="mb-1.5 block text-sm font-medium text-ink">
              Diferenciais (um por linha)
            </label>
            <textarea
              id="plan-features"
              rows={5}
              className="w-full rounded-lg border border-line-strong bg-surface p-3 text-sm text-ink focus:border-primary focus:outline-none"
              value={form.featuresText}
              onChange={(event) => setForm({ ...form, featuresText: event.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button loading={update.isPending} onClick={saveEdit}>Salvar</Button>
          </div>

          {editing?.nickname === 'assinatura' && (
            <div className="mt-6 border-t border-line pt-4">
              <div className="flex items-center gap-2 mb-3">
                <LinkIcon className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-ink">Links de Checkout (Multi-Vendedor)</h3>
              </div>
              <p className="text-xs text-muted mb-3">
                Adicione N links de produtos da PerfectPay. Cada link tem um <code className="bg-surface px-1 rounded">productCode</code> único.
                Quando o webhook receber uma venda, o sistema reconhece o produto e concede o plano "Assinatura".
              </p>

              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] mb-3">
                <InputField
                  label="Product Code (PerfectPay)"
                  placeholder="PPU_..."
                  value={checkoutLinkForm.productCode}
                  onChange={(e) => setCheckoutLinkForm({ ...checkoutLinkForm, productCode: e.target.value })}
                />
                <InputField
                  label="Plan Code (opcional)"
                  placeholder="PRO, LITE..."
                  value={checkoutLinkForm.planCode}
                  onChange={(e) => setCheckoutLinkForm({ ...checkoutLinkForm, planCode: e.target.value })}
                />
                <div className="flex items-end pb-2">
                  <Button
                    onClick={() => createLink.mutate(checkoutLinkForm)}
                    disabled={!checkoutLinkForm.productCode.trim() || createLink.isPending}
                    loading={createLink.isPending}
                  >
                    <Plus className="size-4" /> Adicionar
                  </Button>
                </div>
              </div>

              {checkoutLinks && checkoutLinks.length > 0 ? (
                <Table>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className="px-3 py-2 text-left">Código</th>
                      <th className="px-3 py-2 text-left">Seller</th>
                      <th className="px-3 py-2 text-left">Ativo</th>
                      <th className="px-3 py-2 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(checkoutLinks as ICheckoutLink[]).map((link) => (
                      <tr key={link.checkoutLinkId} className={tableRowClass}>
                        <td className={tableCellClass}>
                          <code className="text-xs">{link.compositeCode}</code>
                        </td>
                        <td className={tableCellClass}>
                          <span className="text-xs text-muted">{link.sellerId}</span>
                        </td>
                        <td className={tableCellClass}>
                          <Badge variant={link.active ? 'success' : 'danger'}>{link.active ? 'Sim' : 'Não'}</Badge>
                        </td>
                        <td className={`${tableCellClass} text-right`}>
                          <button
                            type="button"
                            title="Remover link"
                            onClick={() => {
                              if (confirm(`Remover link ${link.compositeCode}?`)) {
                                removeLink.mutate(link.checkoutLinkId)
                              }
                            }}
                            className="rounded p-1 text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="text-xs text-muted text-center py-4">Nenhum link cadastrado</p>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
