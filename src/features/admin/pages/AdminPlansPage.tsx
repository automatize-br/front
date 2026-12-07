import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Pencil, Star, Plus, Trash2, Link as LinkIcon, Power, PowerOff } from 'lucide-react'

import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { planApi } from '../../../services/planApi.ts'
import { checkoutLinkApi, type ICheckoutLink } from '../../../services/checkoutLinkApi.ts'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { KNOWN_LEVELS, planLabel } from '../../../types/plan.ts'

const MARKETPLACE_LABELS: Record<string, string> = {
  shopee: 'Shopee',
  amazon: 'Amazon',
  mercadolivre: 'Mercado Livre',
  magalu: 'Magalu',
  netshoes: 'Netshoes',
  aliexpress: 'AliExpress',
  tiktokshop: 'TikTok Shop',
  shein: 'Shein',
  temu: 'Temu',
  casasbahia: 'Casas Bahia',
  pontofrio: 'Ponto Frio',
  americanas: 'Americanas',
  kabum: 'KaBuM!',
  centauro: 'Centauro',
  renner: 'Renner',
  riachuelo: 'Riachuelo',
  dafiti: 'Dafiti',
  zattini: 'Zattini',
  boticario: 'O Boticário',
}

function marketplaceLabel(value: string): string {
  return MARKETPLACE_LABELS[value] ?? value
}
import type { IPlan, IPlanCreatePayload, IPlanLimits, IPlanUpdatePayload } from '../../../types/plan.ts'
import type { UserLevel } from '../../../types/user.ts'

// Recursos (limites) que o PLANO concede ao usuário.
const LIMIT_FIELDS: { key: Exclude<keyof IPlanLimits, 'marketplaces' | 'pollsEnabled' | 'memberAnalyticsEnabled' | 'metricsEnabled' | 'copyOfferEnabled'>; label: string }[] = [
  { key: 'segments', label: 'Segmentos' },
  { key: 'whatsappConnections', label: 'Conexões WhatsApp' },
  { key: 'telegramConnections', label: 'Conexões Telegram' },
  { key: 'automations', label: 'Automações' },
  { key: 'sendingGroups', label: 'Grupos de envio' },
  { key: 'monitoringGroups', label: 'Grupos monitorados (0 = sem limite)' },
  { key: 'aiMessagesPerDay', label: 'Mensagens aprimoradas/dia' },
  { key: 'dailyPerGroup', label: 'Envios por grupo/dia (anti-spam)' },
  { key: 'messagesPerHour', label: 'Envios por hora (anti-spam)' },
  { key: 'dailyUserTotal', label: 'Teto de envios/dia do usuário (0 = sem teto)' },
  { key: 'minSendGapMinutes', label: 'Piso entre envios do grupo (min, mínimo 10)' },
  { key: 'groupsPerSend', label: 'Grupos por envio (0 = todos os ativos)' },
  { key: 'mlCapturesPerDay', label: 'Capturas do Mercado Livre/dia (2 por vez)' },
]

interface EditForm {
  name: string
  nickname: UserLevel | ''

  description: string
  priceReais: string
  interval: 'month' | 'year'
  checkoutUrl: string
  highlight: boolean
  limits: Record<Exclude<keyof IPlanLimits, 'marketplaces' | 'pollsEnabled' | 'memberAnalyticsEnabled' | 'metricsEnabled' | 'copyOfferEnabled'>, string>
  /** Plataformas incluídas (vazio = todas as ativas do catálogo). */
  marketplaces: string[]
  /** Recursos inclusos (Enquetes, Análise de membros, Métricas); padrão true. */
  gates: { polls: boolean; memberAnalytics: boolean; metrics: boolean; copyOffer: boolean }
  featuresText: string
}

const EMPTY_LIMITS: Record<Exclude<keyof IPlanLimits, 'marketplaces' | 'pollsEnabled' | 'memberAnalyticsEnabled' | 'metricsEnabled' | 'copyOfferEnabled'>, string> = {
  segments: '0',
  whatsappConnections: '0',
  telegramConnections: '0',
  automations: '0',
  sendingGroups: '0',
  monitoringGroups: '0',
  aiMessagesPerDay: '0',
  dailyPerGroup: '0',
  messagesPerHour: '0',
  dailyUserTotal: '0',
  minSendGapMinutes: '10',
  groupsPerSend: '1',
  mlCapturesPerDay: '10',
}

const EMPTY_FORM: EditForm = {
  name: '',
  nickname: '',

  description: '',
  priceReais: '0.00',
  interval: 'month',
  checkoutUrl: '',
  highlight: false,
  limits: { ...EMPTY_LIMITS },
  marketplaces: [],
  gates: { polls: true, memberAnalytics: true, metrics: true, copyOffer: true },
  featuresText: '',
}

export default function AdminPlansPage() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<IPlan | null>(null)
  // `creating` = modal aberto em modo CRIAÇÃO (sem plano carregado).
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<EditForm>(EMPTY_FORM)
  const [checkoutLinkUrl, setCheckoutLinkUrl] = useState('')
  const [checkoutLinkName, setCheckoutLinkName] = useState('')
  const [manualCode, setManualCode] = useState('')

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: planApi.getAllPlans,
  })

  const { data: checkoutLinks, refetch: refetchLinks } = useQuery({
    queryKey: ['admin', 'checkout-links'],
    queryFn: checkoutLinkApi.list,
  })

  // Catálogo de plataformas para a multi-seleção "Plataformas incluídas".
  const { data: platformCatalog } = useQuery({
    queryKey: ['admin', 'platforms'],
    queryFn: adminApi.platformCatalog,
  })
  const platformOptions = (platformCatalog ?? []).map((entry) => ({
    value: entry.marketplace,
    label: marketplaceLabel(entry.marketplace),
    active: entry.active,
  }))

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

  const create = useMutation({
    mutationFn: (payload: IPlanCreatePayload) => planApi.createPlan(payload),
    onSuccess: (plan) => {
      invalidate()
      setCreating(false)
      setEditing(plan)
      toast.success(`Plano "${plan.name}" criado. Agora adicione o link de checkout.`)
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

  // Ativar/desativar direto na listagem. Desativar mantém o documento e os
  // limites de quem já está no nível; só tira o plano da venda/listagem pública.
  const setActive = useMutation({
    mutationFn: ({ planId, active }: { planId: string; active: boolean }) => planApi.updatePlan(planId, { active }),
    onSuccess: (_plan, variables) => {
      invalidate()
      toast.success(variables.active ? 'Plano ativado.' : 'Plano desativado.')
    },
    onError,
  })

  // Excluir (soft delete): sai das listagens e NÃO migra quem já está no nível —
  // esses usuários passam a usar os limites padrão do sistema.
  const removePlan = useMutation({
    mutationFn: (planId: string) => planApi.deletePlan(planId),
    onSuccess: () => {
      invalidate()
      toast.success('Plano excluído.')
    },
    onError,
  })

  const createLink = useMutation({
    mutationFn: (data: { productCode: string; name?: string | null; planCode?: string | null; checkoutUrl: string }) =>
      checkoutLinkApi.create({ ...data, planId: editing!.planId }),
    onSuccess: () => {
      refetchLinks()
      toast.success('Link de checkout adicionado')
      setCheckoutLinkUrl('')
      setCheckoutLinkName('')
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

  function extractProductCodeFromUrl(url: string): string | null {
    try {
      const u = new URL(url)
      // Extrai o último segmento da URL, independente do domínio
      // Exemplos:
      // https://go.perfectpay.com.br/PPU58CQG61 → PPU58CQG61
      // https://pay.perfectpay.com.br/produto/PPU58CQG61 → PPU58CQG61
      // https://checkout.vupia.com/PPU58CQG61?ref=123 → PPU58CQG61
      const pathSegments = u.pathname.split('/').filter(Boolean)
      const lastSegment = pathSegments[pathSegments.length - 1]
      
      // Valida se parece um código (alphanumérico, 10+ caracteres)
      if (lastSegment && /^[A-Z0-9-]{10,}$/i.test(lastSegment)) {
        return lastSegment
      }
      
      return null
    } catch {
      return null
    }
  }

  function handleAddLink() {
    if (!checkoutLinkUrl.trim()) {
      toast.error('Informe a URL do checkout')
      return
    }
    
    // Usa código manual se fornecido, senão tenta extrair da URL
    const productCode = manualCode.trim() || extractProductCodeFromUrl(checkoutLinkUrl)
    
    if (!productCode) {
      toast.error('Não foi possível extrair o código da URL. Use o campo "Código Manual" abaixo.')
      return
    }
    
    createLink.mutate({ productCode, name: checkoutLinkName.trim() || null, checkoutUrl: checkoutLinkUrl })
    setCheckoutLinkUrl('')
    setCheckoutLinkName('')
    setManualCode('')
  }

  function openCreate() {
    setEditing(null)
    setCreating(true)
    setForm({ ...EMPTY_FORM, limits: { ...EMPTY_LIMITS } })
  }

  function closeModal() {
    setCreating(false)
    setEditing(null)
  }

  function openEdit(plan: IPlan) {
    setCreating(false)
    setEditing(plan)
    setForm({
      name: plan.name,
      nickname: plan.nickname,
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
        dailyUserTotal: String(plan.limits.dailyUserTotal ?? 0),
        minSendGapMinutes: String(plan.limits.minSendGapMinutes ?? 10),
        groupsPerSend: String(plan.limits.groupsPerSend ?? 0),
        mlCapturesPerDay: String(plan.limits.mlCapturesPerDay ?? 10),
      },
      marketplaces: [...(plan.limits.marketplaces ?? [])],
      gates: {
        polls: plan.limits.pollsEnabled !== false,
        memberAnalytics: plan.limits.memberAnalyticsEnabled !== false,
        metrics: plan.limits.metricsEnabled !== false,
        copyOffer: plan.limits.copyOfferEnabled !== false,
      },
      featuresText: plan.features.join('\n'),
    })
  }

  function saveEdit() {
    // Modo CRIAÇÃO: nickname é obrigatório e define o nível concedido.
    if (creating) {
      if (!form.name.trim()) return toast.error('Informe o nome do plano.')
      if (!form.nickname.trim()) return toast.error('Informe o nível (nome) do plano.')
    }
    if (!creating && !editing) return
    const price = Number(form.priceReais.replace(',', '.'))
    const limits = {
      ...Object.fromEntries(
        LIMIT_FIELDS.map(({ key }) => [key, Math.max(0, Math.round(Number(form.limits[key]) || 0))]),
      ),
      marketplaces: form.marketplaces,
      pollsEnabled: form.gates.polls,
      memberAnalyticsEnabled: form.gates.memberAnalytics,
      metricsEnabled: form.gates.metrics,
      copyOfferEnabled: form.gates.copyOffer,
    } as unknown as IPlanLimits
    const features = form.featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (creating) {
      const payload: IPlanCreatePayload = {
        name: form.name.trim(),
        nickname: form.nickname as UserLevel,
        description: form.description.trim() || null,
        priceCents: Number.isFinite(price) ? Math.round(price * 100) : 0,
        interval: form.interval,
        checkoutUrl: form.checkoutUrl.trim() || null,
        highlight: form.highlight,
        limits,
        features,
      }
      create.mutate(payload)
      return
    }

    const patch: IPlanUpdatePayload = {
      name: form.name.trim(),
      nickname: form.nickname.trim().toLowerCase(),
      description: form.description.trim() || null,
      priceCents: Number.isFinite(price) ? Math.round(price * 100) : 0,
      interval: form.interval,
      checkoutUrl: form.checkoutUrl.trim() || null,
      highlight: form.highlight,
      limits,
      features,
    }
    update.mutate({ planId: editing!.planId, patch })
  }

  const plans = data ?? []

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-ink">Planos</h2>
            <p className="mt-0.5 max-w-2xl text-xs text-muted">
              Crie um plano para cada checkout vendido. O <strong>nível (apelido)</strong> é o que o usuário recebe ao comprar;
              depois de criar, adicione o <strong>link de checkout</strong> da PerfectPay.
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="size-4" aria-hidden /> Novo plano
          </Button>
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
              {plans.map((plan) => {
                // Mostra SEMPRE o link do PLANO (`tb_plans.checkoutUrl`). O cadastro
                // em "Links de Checkout" espelha esse campo no backend — se estiver
                // vazio é porque nenhum link foi registrado no plano.
                const planLinks = (checkoutLinks as ICheckoutLink[] | undefined)?.filter((link) => link.planId === plan.planId) ?? []
                const shownLink = plan.checkoutUrl ?? null
                return (
              <tr key={plan.planId} className={tableRowClass}>
                <td className={tableCellClass}>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">{plan.name}</span>
                      {plan.highlight && <Badge variant="info">destaque</Badge>}
                      {planLinks.length > 0 && (
                        <Badge variant="success">{planLinks.length} link(s)</Badge>
                      )}
                    </div>
                    <span
                      className={`truncate text-[11px] ${shownLink ? 'text-muted' : 'text-warning'}`}
                      title={shownLink ?? 'Nenhum link de checkout registrado neste plano'}
                    >
                      {shownLink ?? 'sem link de checkout'}
                    </span>
                  </div>
                </td>
                  <td className={`${tableCellClass} text-xs text-muted`}>{planLabel(plan.nickname)}</td>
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
                      <button
                        type="button"
                        title={plan.active ? 'Desativar plano' : 'Ativar plano'}
                        aria-label={`${plan.active ? 'Desativar' : 'Ativar'} ${plan.name}`}
                        className={`rounded-lg p-2 transition-colors ${
                          plan.active ? 'text-warning hover:bg-warning/10' : 'text-success hover:bg-success/10'
                        }`}
                        disabled={setActive.isPending}
                        onClick={() => {
                          if (
                            plan.active &&
                            plan.isSubscription &&
                            !confirm(
                              `"${plan.name}" é o plano de ASSINATURA da plataforma.\n\nDesativar remove o checkout do cadastro. Continuar?`,
                            )
                          ) {
                            return
                          }
                          setActive.mutate({ planId: plan.planId, active: !plan.active })
                        }}
                      >
                        {plan.active ? <PowerOff className="size-4" aria-hidden /> : <Power className="size-4" aria-hidden />}
                      </button>
                      <button
                        type="button"
                        title="Excluir plano"
                        aria-label={`Excluir ${plan.name}`}
                        className="rounded-lg p-2 text-danger hover:bg-danger/10 transition-colors"
                        disabled={removePlan.isPending}
                        onClick={() => {
                          const extra = plan.isSubscription
                            ? '\n\nATENÇÃO: este é o plano de ASSINATURA da plataforma — o checkout do cadastro deixará de funcionar.'
                            : ''
                          const confirmed = confirm(
                            `Excluir o plano "${plan.name}"?${extra}\n\n` +
                              `Quem já está no nível "${plan.nickname}" não é migrado e passa a usar os limites padrão do sistema.`,
                          )
                          if (confirmed) removePlan.mutate(plan.planId)
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={creating || editing !== null}
        title={creating ? 'Novo plano' : 'Editar plano'}
        description={
          creating
            ? 'O nível é permanente: é ele que fica no usuário após a compra.'
            : editing
              ? planLabel(editing.nickname)
              : undefined
        }
        onClose={closeModal}
        className="max-w-[1400px]"
        closeOnOverlayClick={false}
      >
        <div className="space-y-6">
          {/* Formulário do plano */}
          <div>
            <InputField
              label="Nível do plano (= nome do plano no sistema)"
              placeholder="essencial"
              value={form.nickname}
              onChange={(event) => setForm({ ...form, nickname: event.target.value })}
              list="plan-level-suggestions"
            />
            <datalist id="plan-level-suggestions">
              {KNOWN_LEVELS.map((level) => (
                <option key={level} value={level} />
              ))}
            </datalist>
            <p className="mt-1 text-[11px] text-muted">
              Texto livre em minúsculas (2..32): letras, números, <code>-</code> e <code>_</code>. É o valor que fica no
              usuário após a compra. Deve ser único entre os planos ativos.
              {!creating && editing ? (
                <>
                  {' '}
                  <strong className="text-warning">
                    Renomear não migra quem já está nesse nível.
                  </strong>
                </>
              ) : null}
            </p>
          </div>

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
              <Select
                id="plan-interval"
                className="w-full"
                value={form.interval}
                onChange={(value) => setForm({ ...form, interval: value as 'month' | 'year' })}
                options={[
                  { value: 'month', label: 'Mensal' },
                  { value: 'year', label: 'Anual' },
                ]}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <Toggle checked={form.highlight} onChange={(checked) => setForm({ ...form, highlight: checked })} label="Destacar plano" />
                Destacar
              </label>
            </div>
          </div>

          <InputField label="Descrição" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />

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
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Plataformas incluídas</p>
              <div className="flex gap-3 text-xs">
                <button
                  type="button"
                  className="font-medium text-primary"
                  onClick={() => setForm({ ...form, marketplaces: platformOptions.map((option) => option.value) })}
                >
                  Todas
                </button>
                <button
                  type="button"
                  className="font-medium text-muted"
                  onClick={() => setForm({ ...form, marketplaces: [] })}
                >
                  Limpar
                </button>
              </div>
            </div>
            <p className="mb-2 text-xs text-muted">
              Nenhuma marcada = <strong>todas as plataformas ativas</strong> (padrão — não bloqueia ninguém). Marcadas
              restringem credenciais, busca e disparo ao plano.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {platformOptions.map((option) => {
                const checked = form.marketplaces.includes(option.value)
                return (
                  <label
                    key={option.value}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                      checked ? 'border-primary bg-primary/5 text-ink' : 'border-line text-muted'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--color-primary)]"
                      checked={checked}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          marketplaces: event.target.checked
                            ? [...form.marketplaces, option.value]
                            : form.marketplaces.filter((item) => item !== option.value),
                        })
                      }
                    />
                    <span className="min-w-0 truncate">{option.label}</span>
                    {!option.active && <span className="text-[10px] uppercase text-warning">inativa</span>}
                  </label>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Recursos inclusos</p>
            <p className="mb-2 text-xs text-muted">
              Desmarcado = bloqueado no plano (a aba aparece com cadeado e o acesso retorna erro de upgrade).
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ['polls', 'Enquetes'],
                ['memberAnalytics', 'Análise de membros'],
                ['metrics', 'Métricas Shopee'],
                ['copyOffer', 'Copiador de Ofertas'],
              ] as const).map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    form.gates[key] ? 'border-primary bg-primary/5 text-ink' : 'border-line text-muted'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-primary)]"
                    checked={form.gates[key]}
                    onChange={(event) => setForm({ ...form, gates: { ...form.gates, [key]: event.target.checked } })}
                  />
                  <span className="min-w-0 truncate">{label}</span>
                </label>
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

          {/* Gestão de links/códigos — liberada para TODOS os planos locais.
              O nome do plano é o que decide o evento (ex.: 'assinatura'). */}
          {editing && (
            <div className="border-t border-line pt-6">
              <div className="flex items-center gap-2 mb-3">
                <LinkIcon className="size-5 text-primary" />
                <h3 className="text-base font-bold text-ink">Links de Checkout (Multi-Vendedor)</h3>
                {checkoutLinks && (
                  <Badge variant="info">
                    {(checkoutLinks as ICheckoutLink[]).filter((link) => link.planId === editing.planId).length} link(s)
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted mb-4">
                Adicione URLs de checkout da PerfectPay. O sistema extrai o código automaticamente e reconhece vendas pelo webhook.
              </p>

              <div className="space-y-3 mb-4">
                <div>
                  <InputField
                    label="Nome de Referência"
                    placeholder="Ex: João Silva - Vendedor A"
                    value={checkoutLinkName}
                    onChange={(e) => setCheckoutLinkName(e.target.value)}
                  />
                  <p className="text-xs text-muted mt-1">Identificação do vendedor ou origem do link</p>
                </div>

                <div>
                  <InputField
                    label="URL do Checkout"
                    placeholder="https://go.perfectpay.com.br/PPU58CQG61"
                    value={checkoutLinkUrl}
                    onChange={(e) => setCheckoutLinkUrl(e.target.value)}
                  />
                  <p className="text-xs text-muted mt-1">Cole a URL completa do checkout</p>
                </div>
                
                <div>
                  <InputField
                    label="Código Manual (opcional)"
                    placeholder="PPU58CQG61"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                  />
                  <p className="text-xs text-muted mt-1">Preencha apenas se a extração automática falhar</p>
                </div>

                <Button
                  onClick={handleAddLink}
                  disabled={!checkoutLinkName.trim() || !checkoutLinkUrl.trim() || createLink.isPending}
                  loading={createLink.isPending}
                  className="w-full"
                >
                  <Plus className="size-4" /> Adicionar Link
                </Button>
              </div>

              {checkoutLinks && (checkoutLinks as ICheckoutLink[]).some((link) => link.planId === editing.planId) ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-line">
                        <th className="px-3 py-2 text-left text-xs font-semibold text-muted">NOME</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-muted">CÓDIGO</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-muted">SELLER</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold text-muted">STATUS</th>
                        <th className="px-3 py-2 text-right text-xs font-semibold text-muted">AÇÕES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(checkoutLinks as ICheckoutLink[]).filter((link) => link.planId === editing.planId).map((link) => (
                        <tr key={link.checkoutLinkId} className="border-b border-line/50 hover:bg-surface">
                          <td className="px-3 py-2">
                            <span className="text-sm text-ink font-medium">
                              {link.name || <span className="text-muted italic">sem nome</span>}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <code className="text-xs font-mono bg-surface px-2 py-1 rounded border border-line">
                              {link.compositeCode}
                            </code>
                          </td>
                          <td className="px-3 py-2">
                            <span className="text-xs text-muted">{link.sellerId}</span>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={link.active ? 'success' : 'danger'}>
                              {link.active ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              title="Remover link"
                              onClick={() => {
                                if (confirm(`Remover link ${link.compositeCode}?`)) {
                                  removeLink.mutate(link.checkoutLinkId)
                                }
                              }}
                              className="rounded p-2 text-danger hover:bg-danger/10 transition-colors"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Card className="p-8 text-center">
                  <LinkIcon className="size-12 text-muted mx-auto mb-2" />
                  <p className="text-sm text-muted">Nenhum link de checkout cadastrado</p>
                  <p className="text-xs text-muted mt-1">Adicione URLs da PerfectPay acima</p>
                </Card>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-line">
            <Button variant="ghost" onClick={closeModal}>Cancelar</Button>
            <Button loading={creating ? create.isPending : update.isPending} onClick={saveEdit}>
              {creating ? 'Criar plano' : 'Salvar'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
