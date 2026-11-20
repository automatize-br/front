import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CreditCard, ExternalLink, Pencil, Plus, PowerOff } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { planApi } from '../../../services/planApi.ts'
import { planCheckoutApi } from '../../../services/planCheckoutApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { centsToInput, parseAmountToCents } from '../../../utils/money.ts'
import type { IPlan } from '../../../types/plan.ts'
import type { IPlanCheckout, IPlanCheckoutPayload, PlanGateway } from '../../../types/planCheckout.ts'

// ============================================================================
// Checkout por gateway (Cakto × PerfectPay).
//
// O PLANO é um só (o nível do usuário). Aqui fica o que muda por gateway:
// identificador externo (Cakto: offer.id da URL; PerfectPay: productCode),
// URL do checkout, valor cobrado e intervalo.
//
// O webhook usa essa tabela para achar o plano com UMA consulta por índice —
// sem varrer todos os planos.
// ============================================================================

const GATEWAY_OPTIONS = [
  { value: 'all', label: 'Todos os gateways' },
  { value: 'cakto', label: 'Cakto' },
  { value: 'perfectpay', label: 'PerfectPay' },
]

const FORM_GATEWAY_OPTIONS = [
  { value: 'cakto', label: 'Cakto' },
  { value: 'perfectpay', label: 'PerfectPay' },
]

const INTERVAL_OPTIONS = [
  { value: 'month', label: 'Mensal' },
  { value: 'year', label: 'Anual' },
]

interface FormState {
  gateway: PlanGateway
  externalId: string
  externalProductId: string
  planNickname: string
  label: string
  checkoutUrl: string
  amount: string
  interval: 'month' | 'year'
  active: boolean
}

const EMPTY_FORM: FormState = {
  gateway: 'cakto',
  externalId: '',
  externalProductId: '',
  planNickname: '',
  label: '',
  checkoutUrl: '',
  amount: '',
  interval: 'month',
  active: true,
}

const GATEWAY_LABEL: Record<PlanGateway, string> = { cakto: 'Cakto', perfectpay: 'PerfectPay' }
const INTERVAL_LABEL: Record<'month' | 'year', string> = { month: 'Mensal', year: 'Anual' }

export default function AdminPlanCheckoutsPage() {
  const queryClient = useQueryClient()
  const [gatewayFilter, setGatewayFilter] = useState<'all' | PlanGateway>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<IPlanCheckout | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)

  const linksQuery = useQuery({
    queryKey: ['plan-checkouts', gatewayFilter],
    queryFn: () => planCheckoutApi.list(gatewayFilter),
  })
  const plansQuery = useQuery({ queryKey: ['plans'], queryFn: planApi.getAllPlans })

  // `useMemo` na origem: o `?? []` cria um array novo a cada render e
  // invalidaria os memos abaixo (warning de exhaustive-deps).
  const plans = useMemo<IPlan[]>(() => plansQuery.data ?? [], [plansQuery.data])
  const planOptions = useMemo(
    () => plans.map((plan: IPlan) => ({ value: plan.nickname, label: `${plan.name} (${plan.nickname})` })),
    [plans],
  )
  const planNameByNickname = useMemo(() => {
    const map = new Map<string, string>()
    for (const plan of plans) map.set(plan.nickname, plan.name)
    return map
  }, [plans])

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['plan-checkouts'] })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  const openEdit = (link: IPlanCheckout) => {
    setEditing(link)
    setForm({
      gateway: link.gateway,
      externalId: link.externalId,
      externalProductId: link.externalProductId ?? '',
      planNickname: link.planNickname,
      label: link.label ?? '',
      checkoutUrl: link.checkoutUrl,
      amount: centsToInput(link.amountCents),
      interval: link.interval ?? 'month',
      active: link.active,
    })
    setModalOpen(true)
  }

  const buildPayload = (): IPlanCheckoutPayload => ({
    gateway: form.gateway,
    externalId: form.externalId.trim(),
    externalProductId: form.externalProductId.trim() || null,
    planNickname: form.planNickname,
    label: form.label.trim() || null,
    checkoutUrl: form.checkoutUrl.trim(),
    amountCents: parseAmountToCents(form.amount),
    interval: form.interval,
    active: form.active,
  })

  const save = useMutation({
    mutationFn: () => {
      const payload = buildPayload()
      return editing ? planCheckoutApi.update(editing.planCheckoutId, payload) : planCheckoutApi.create(payload)
    },
    onSuccess: () => {
      invalidate()
      setModalOpen(false)
      toast.success(editing ? 'Link atualizado.' : 'Link criado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggleActive = useMutation({
    mutationFn: ({ link, active }: { link: IPlanCheckout; active: boolean }) =>
      planCheckoutApi.update(link.planCheckoutId, { active }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const deactivate = useMutation({
    mutationFn: (link: IPlanCheckout) => planCheckoutApi.deactivate(link.planCheckoutId),
    onSuccess: () => {
      invalidate()
      toast.success('Link desativado (o webhook deixa de resolver por ele).')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const links = linksQuery.data ?? []
  const canSave =
    form.externalId.trim().length >= 2 &&
    form.planNickname.length > 0 &&
    form.checkoutUrl.trim().startsWith('https://') &&
    !save.isPending

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
            <CreditCard className="size-5 text-primary" aria-hidden />
            Checkout por gateway
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Liga o identificador externo de cada gateway ao plano interno. O webhook resolve o plano com uma
            consulta indexada — sem varrer os planos. Na Cakto o identificador é o sufixo da URL
            (<code>pay.cakto.com.br/&lt;offer.id&gt;</code>); na PerfectPay é o <code>productCode</code>.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" aria-hidden />
          Novo link
        </Button>
      </div>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div className="w-56">
          <Select
            label="Gateway"
            options={GATEWAY_OPTIONS}
            value={gatewayFilter}
            onChange={(value) => setGatewayFilter(value as 'all' | PlanGateway)}
          />
        </div>
        <p className="pb-2 text-xs text-muted">
          {links.length} link(s) · {links.filter((link) => link.active).length} ativo(s)
        </p>
      </Card>

      {linksQuery.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
      ) : links.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Nenhum link cadastrado"
          description="Cadastre o identificador de cada oferta/produto do gateway para o webhook conceder o plano certo."
          action={<Button onClick={openCreate}>Cadastrar o primeiro</Button>}
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3 text-left">Gateway</th>
                <th className="px-4 py-3 text-left">Identificador</th>
                <th className="px-4 py-3 text-left">Plano</th>
                <th className="px-4 py-3 text-left">Valor</th>
                <th className="px-4 py-3 text-left">Intervalo</th>
                <th className="px-4 py-3 text-left">Checkout</th>
                <th className="px-4 py-3 text-left">Ativo</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link) => (
                <tr key={link.planCheckoutId} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <Badge variant={link.gateway === 'cakto' ? 'info' : 'neutral'}>{GATEWAY_LABEL[link.gateway]}</Badge>
                  </td>
                  <td className={tableCellClass}>
                    <span className="font-mono text-xs text-ink">{link.externalId}</span>
                    {link.label && <p className="text-xs text-muted">{link.label}</p>}
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-sm text-ink">{planNameByNickname.get(link.planNickname) ?? link.planNickname}</span>
                    <p className="text-xs text-muted">{link.planNickname}</p>
                  </td>
                  <td className={tableCellClass}>{link.amountCents !== null ? formatBRL(link.amountCents) : '—'}</td>
                  <td className={tableCellClass}>{link.interval ? INTERVAL_LABEL[link.interval] : '—'}</td>
                  <td className={tableCellClass}>
                    <a
                      href={link.checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      abrir <ExternalLink className="size-3" aria-hidden />
                    </a>
                  </td>
                  <td className={tableCellClass}>
                    <Toggle
                      checked={link.active}
                      onChange={(active) => toggleActive.mutate({ link, active })}
                      label={`Ativar link ${link.externalId}`}
                    />
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label="Editar link"
                        className="rounded-lg p-2 text-muted hover:bg-hover hover:text-ink"
                        onClick={() => openEdit(link)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Desativar link"
                        disabled={!link.active || deactivate.isPending}
                        className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                        onClick={() => {
                          if (window.confirm(`Desativar o link ${link.externalId}?`)) deactivate.mutate(link)
                        }}
                      >
                        <PowerOff className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Editar link de checkout' : 'Novo link de checkout'}
        description="Ao salvar, o webhook passa a resolver este identificador para o plano escolhido."
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Gateway"
              options={FORM_GATEWAY_OPTIONS}
              value={form.gateway}
              onChange={(value) => setForm({ ...form, gateway: value as PlanGateway })}
            />
            <Select
              label="Plano interno"
              options={planOptions}
              value={form.planNickname || null}
              onChange={(value) => setForm({ ...form, planNickname: value })}
              placeholder="Selecione o plano"
              searchable
            />
          </div>

          <InputField
            label={form.gateway === 'cakto' ? 'Oferta (offer.id)' : 'Product code'}
            placeholder={form.gateway === 'cakto' ? 'ay524br' : 'PPPBFGOC-PPLQQR1JR'}
            value={form.externalId}
            onChange={(event) => setForm({ ...form, externalId: event.target.value })}
            hint={
              form.gateway === 'cakto'
                ? 'Sufixo da URL de checkout (pay.cakto.com.br/<offer.id>).'
                : 'Código do produto/plano na PerfectPay.'
            }
          />

          <InputField
            label="Nome comercial (opcional)"
            placeholder="Robô Prime — Mensal"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
          />

          <InputField
            label="URL do checkout"
            placeholder="https://pay.cakto.com.br/ay524br"
            value={form.checkoutUrl}
            onChange={(event) => setForm({ ...form, checkoutUrl: event.target.value })}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <InputField
              label="Valor cobrado (R$)"
              placeholder="29,90"
              value={form.amount}
              onChange={(event) => setForm({ ...form, amount: event.target.value })}
              hint="Opcional. Pode divergir do preço do plano (cupom/gateway)."
            />
            <Select
              label="Intervalo"
              options={INTERVAL_OPTIONS}
              value={form.interval}
              onChange={(value) => setForm({ ...form, interval: value as 'month' | 'year' })}
            />
          </div>

          <div className="flex items-center gap-2">
            <Toggle
              checked={form.active}
              onChange={(active) => setForm({ ...form, active })}
              label="Link ativo"
            />
            <span className="text-sm text-ink">Ativo (o webhook resolve por este link)</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={!canSave} loading={save.isPending} onClick={() => save.mutate()}>
              {editing ? 'Salvar' : 'Criar link'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
