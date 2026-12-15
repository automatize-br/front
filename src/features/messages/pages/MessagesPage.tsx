import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { safeImageUrl } from '../../../utils/urlSafety.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AtSign, CalendarClock, CircleDot, Eye, Maximize2, Send, TicketPercent, Zap } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import DateTimeField from '../../../components/ui/DateTimeField.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import SendFormatField from '../components/SendFormatField.tsx'
import CouponPicker, { useResolvedCoupon } from '../../coupons/components/CouponPicker.tsx'
import { formatCouponBenefit } from '../../coupons/couponFormat.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { productApi } from '../../../services/productApi.ts'
import { couponApi } from '../../../services/couponApi.ts'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { planApi } from '../../../services/planApi.ts'
import PlanLimitInline from '../../plans/components/PlanLimitInline.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { SendFormat } from '../../../types/message.ts'

// ============================================================================
// Enviar Mensagens — composer (spec §11): conta → grupos → template+produto
// OU texto livre → preview → confirmação explícita (contagem de grupos) →
// enviar agora ou agendar.
// ============================================================================

function minLocalDateTime(): string {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
  return date.toISOString().slice(0, 16)
}

// Campos personalizados usados no template ({{custom.<nome>}} e {{#if custom.<nome>}})
function extractCustomFields(content: string): string[] {
  const names = new Set<string>()
  for (const match of content.matchAll(/\{\{\s*(?:#if\s+)?custom\.([A-Za-z0-9_]+)/g)) {
    if (match[1]) names.add(match[1])
  }
  return [...names]
}

// Demonstração LEGÍVEL do template: troca variáveis por exemplos e mantém o
// ramo "if" dos condicionais (evita mostrar {{...}} cru, que parece quebrado).
function sampleRender(content: string): string {
  const samples: Record<string, string> = {
    'product.name': 'Nome do produto',
    'product.originalPrice': 'R$ 199,90',
    'product.currentPrice': 'R$ 149,90',
    'product.discountPercentage': '25%',
    'product.affiliateUrl': 'https://seu-link-de-afiliado',
    'product.coupon': 'CUPOM10',
    'product.couponBenefit': '10% de desconto (até R$ 30,00)',
    'product.couponPrice': 'R$ 186,91',
    'product.couponUrl': 'https://s.shopee.com.br/cupom',
    cta_ia: 'Corra e aproveite!',
  }
  const out = content
    .replace(/\{\{#if\s+[\w.]+\s*\}\}([\s\S]*?)(?:\{\{else\}\}[\s\S]*?)?\{\{\/if\}\}/g, '$1')
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (full, name: string) => {
      if (samples[name]) return samples[name]
      if (name.startsWith('custom.')) return `[${name.slice('custom.'.length)}]`
      return full
    })
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

// Bolha estilo WhatsApp — com a IMAGEM (mídia) em cima e o texto embaixo.
// `break-words`/`overflow-wrap:anywhere` garantem que URLs longas quebrem.
function PreviewBubble({ text, image, large = false }: { text: string; image?: string | null; large?: boolean }) {
  return (
    <div
      className={`ml-auto w-fit max-w-[95%] overflow-hidden rounded-lg rounded-tr-none bg-[#005C4B] text-[#E9EDEF] shadow-sm ${
        large ? 'text-sm' : 'text-xs'
      }`}
    >
      {image ? (
        <img src={safeImageUrl(image)} alt="" className={`w-full object-cover ${large ? 'max-h-80' : 'max-h-56'}`} />
      ) : null}
      <div className="whitespace-pre-wrap break-words px-3 py-2 [overflow-wrap:anywhere]">{text}</div>
    </div>
  )
}

export default function MessagesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const couponLinkText =
    typeof (location.state as { couponLinkText?: unknown } | null)?.couponLinkText === 'string'
      ? (location.state as { couponLinkText: string }).couponLinkText
      : ''

  const [accountId, setAccountId] = useState('')
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [onlyActiveGroups, setOnlyActiveGroups] = useState(true)
  const [mode, setMode] = useState<'template' | 'free' | 'coupon'>(couponLinkText ? 'free' : 'template')
  const [templateId, setTemplateId] = useState('')
  const [productId, setProductId] = useState('')
  const [couponId, setCouponId] = useState<string | null | undefined>(undefined)
  const [couponOnlyId, setCouponOnlyId] = useState('')
  const [freeContent, setFreeContent] = useState(couponLinkText)
  const [freeImageUrl, setFreeImageUrl] = useState('')
  const [customValues, setCustomValues] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<string | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [scheduleAt, setScheduleAt] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [mentionAll, setMentionAll] = useState(false)
  const [postToGroupStatus, setPostToGroupStatus] = useState(false)
  const [sendFormat, setSendFormat] = useState<SendFormat>('link_preview')

  // Consome o texto de divulgação uma única vez e limpa o state da rota.
  useEffect(() => {
    if (!couponLinkText) return
    navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const connectedAccounts = useMemo(
    () => (accounts ?? []).filter((account) => account.status === 'CONNECTED'),
    [accounts],
  )

  const { data: groupsData } = useQuery({
    queryKey: ['groups', 'composer', accountId],
    queryFn: () => groupApi.list({ whatsappAccountId: accountId, limit: 100 }),
    enabled: Boolean(accountId),
  })

  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })
  const activeTemplates = (templates ?? []).filter((template) => template.active)
  // Template selecionado → demonstração logo abaixo do select (retorno visual)
  const selectedTemplate = activeTemplates.find((template) => template.templateId === templateId) ?? null
  const customFields =
    mode === 'template' && selectedTemplate ? extractCustomFields(selectedTemplate.content) : []
  // Só os campos do template ATUAL (não vaza valores de templates anteriores)
  const scopedCustomValues = Object.fromEntries(customFields.map((field) => [field, customValues[field] ?? '']))

  const { data: productsData } = useQuery({
    queryKey: ['products', 'composer'],
    queryFn: () => productApi.getAll({ limit: 100 }),
  })
  // Produto selecionado → imagem (mídia) mostrada no preview
  const selectedProduct = (productsData?.items ?? []).find((product) => product.productId === productId) ?? null
  const previewImage =
    mode === 'template'
      ? (selectedProduct?.images?.[0] ?? null)
      : mode === 'free' && /^https:\/\//i.test(freeImageUrl.trim())
        ? freeImageUrl.trim()
        : null
  const resolvedCoupon = useResolvedCoupon(productId, couponId)

  const { data: couponsData, isLoading: couponsLoading } = useQuery({
    queryKey: ['coupons', 'composer'],
    queryFn: () => couponApi.getAll({ limit: 100 }),
    enabled: mode === 'coupon',
  })
  const activeCoupons = (couponsData?.items ?? []).filter(
    (coupon) => coupon.status === 'active' || coupon.status === 'scheduled',
  )
  const effectiveCouponOnlyId =
    couponsData && !activeCoupons.some((coupon) => coupon.couponId === couponOnlyId)
      ? ''
      : couponOnlyId

  const groups = groupsData?.items ?? []
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const groupsPerSend = planLimits?.limits.groupsPerSend ?? 0
  const targetGroups = onlyActiveGroups ? groups.filter((group) => group.sendOffers) : groups
  const effectiveGroupIds = onlyActiveGroups ? targetGroups.map((group) => group.groupId) : selectedGroups

  const previewMutation = useMutation({
    mutationFn: () => {
      if (mode === 'template') {
        return messageApi.preview({
          templateId,
          productId,
          ...resolvedCoupon,
          ...(customFields.length > 0 ? { customValues: scopedCustomValues } : {}),
        })
      }
      if (mode === 'free') return messageApi.preview({ content: freeContent })
      return messageApi.preview({ couponOnly: true, couponId: effectiveCouponOnlyId })
    },
    onSuccess: (result) => setPreview(result.content),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const warnedUsageRef = useRef('')

  // Aviso de uso do teto diário (80%/100%) — uma vez por faixa/dia.
  function warnUsage() {
    const usage = planLimits?.usage
    if (!usage || usage.dailyUserTotal <= 0) return
    const ratio = usage.sendsToday / usage.dailyUserTotal
    if (ratio < 0.8) return
    const key = `${usage.day}:${ratio >= 1 ? 'full' : 'near'}`
    if (warnedUsageRef.current === key) return
    warnedUsageRef.current = key
    if (ratio >= 1) {
      toast.error(
        `Você atingiu o teto de ${usage.dailyUserTotal} envios hoje. O limite renova à meia-noite; nada será enviado acima dele.`,
      )
    } else {
      toast.warning(`Você já usou ${usage.sendsToday} de ${usage.dailyUserTotal} envios de hoje.`)
    }
  }

  function buildInput() {
    warnUsage()
    const base = {
      whatsappAccountId: accountId,
      ...(onlyActiveGroups ? { toAllActiveGroups: true } : { groupIds: effectiveGroupIds }),
      ...(mentionAll ? { mentionAll: true } : {}),
      ...(postToGroupStatus ? { postToGroupStatus: true } : {}),
    }
    if (mode === 'template') {
      return {
        ...base,
        templateId,
        productId,
        ...resolvedCoupon,
        sendFormat,
        ...(customFields.length > 0 ? { customValues: scopedCustomValues } : {}),
      }
    }
    if (mode === 'free') {
      return { ...base, content: freeContent, ...(freeImageUrl.trim() ? { imageUrl: freeImageUrl.trim() } : {}) }
    }
    return { ...base, couponOnly: true, couponId: effectiveCouponOnlyId }
  }

  const send = useMutation({
    mutationFn: () => messageApi.send(buildInput()),
    onSuccess: (message) => {
      setConfirmOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['messages'] })
      void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
      toast.success(`Mensagem enviada para ${message.summary.sent} grupo(s)!`)
      resetForm()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const schedule = useMutation({
    mutationFn: () =>
      messageApi.schedule({
        ...buildInput(),
        scheduledAt: new Date(scheduleAt).toISOString(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['schedules'] })
      void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
      toast.success('Disparo agendado! Veja em Agendamentos.')
      resetForm()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function resetForm() {
    setPreview(null)
    setScheduleAt('')
    setSelectedGroups([])
    setCustomValues({})
    setMentionAll(false)
    setPostToGroupStatus(false)
    setSendFormat('link_preview')
    setCouponId(undefined)
    setCouponOnlyId('')
  }

  function changeMode(next: 'template' | 'free' | 'coupon') {
    setMode(next)
    setPreview(null)
  }

  function validate(): string | null {
    if (!accountId) return 'Selecione a conta WhatsApp'
    if (onlyActiveGroups ? targetGroups.length === 0 : effectiveGroupIds.length === 0) {
      return onlyActiveGroups
        ? 'Nenhum grupo com "Enviar Ofertas" ativo nesta conta'
        : 'Selecione pelo menos um grupo'
    }
    if (mode === 'template' && (!templateId || !productId)) return 'Selecione template e produto'
    if (mode === 'free' && !freeContent.trim()) return 'Escreva o conteúdo da mensagem'
    if (mode === 'coupon' && !effectiveCouponOnlyId) return 'Selecione um cupom'
    return null
  }

  const validationError = validate()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Enviar Mensagens</h1>
        <p className="mt-1 text-sm text-muted">
          Escolha a conta, os grupos, monte a mensagem e revise o preview antes de confirmar.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {/* 1. Conta */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-bold text-ink">1 · Conta WhatsApp</h2>
            {connectedAccounts.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma instância conectada. Conecte em{' '}
                <a href="/whatsapp" className="font-semibold text-primary hover:underline">WhatsApp</a>.
              </p>
            ) : (
              <Select
                className="w-full"
                value={accountId}
                onChange={(value) => {
                  setAccountId(value)
                  setSelectedGroups([])
                }}
                aria-label="Conta WhatsApp"
                placeholder="Selecione a conta..."
                options={connectedAccounts.map((account) => ({
                  value: account.whatsappAccountId,
                  label: `${account.displayName || account.instanceName} (${account.groupsCount} grupos)`,
                }))}
              />
            )}
          </Card>

          {/* 2. Grupos */}
          {accountId && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">2 · Grupos de destino</h2>
                <label className="flex items-center gap-2 text-xs font-medium text-muted">
                  <Toggle
                    checked={onlyActiveGroups}
                    onChange={(value) => {
                      if (value && groupsPerSend > 0 && targetGroups.length > groupsPerSend) {
                        toast.warning(`Seu plano permite até ${groupsPerSend} grupo(s) por envio.`)
                        return
                      }
                      setOnlyActiveGroups(value)
                    }}
                    label="Usar apenas grupos com Enviar Ofertas ativo"
                  />
                  Somente grupos ativos ({targetGroups.length})
                </label>
              </div>

              {onlyActiveGroups ? (
                <p className="rounded-lg bg-info px-3.5 py-2.5 text-xs text-primary">
                  O disparo irá para todos os grupos com <strong>Enviar Ofertas</strong> ativo desta conta
                  (gerencie em Grupos de Envio).
                </p>
              ) : groups.length === 0 ? (
                <p className="text-sm text-muted">Nenhum grupo sincronizado nesta conta.</p>
              ) : (
                <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
                  {groups.map((group) => (
                    <li key={group.groupId}>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-hover">
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          checked={selectedGroups.includes(group.groupId)}
                          onChange={(event) => {
                            if (
                              event.target.checked &&
                              groupsPerSend > 0 &&
                              selectedGroups.length >= groupsPerSend
                            ) {
                              toast.warning(`Seu plano permite até ${groupsPerSend} grupo(s) por envio.`)
                              return
                            }
                            setSelectedGroups((current) =>
                              event.target.checked
                                ? [...current, group.groupId]
                                : current.filter((id) => id !== group.groupId),
                            )
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate">{group.name}</span>
                        <span className="text-xs text-muted">{group.participantCount} membros</span>
                        {group.sendOffers && (
                          <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                            ativo
                          </span>
                        )}
                      </label>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <AtSign className="size-4 text-primary" aria-hidden />
                    <span className="text-sm font-medium text-ink">Mencionar todos</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">Marca todos os membros do grupo na mensagem</p>
                </div>
                <Toggle checked={mentionAll} onChange={setMentionAll} label="Mencionar todos os membros" />
              </div>

              <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <CircleDot className="size-4 text-primary" aria-hidden />
                    <span className="text-sm font-medium text-ink">Postar também no status do grupo</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    A oferta também aparece no status, só para os membros de cada grupo (até 10 por grupo por dia).
                  </p>
                </div>
                <Toggle
                  checked={postToGroupStatus}
                  onChange={setPostToGroupStatus}
                  label="Postar também no status do grupo"
                />
              </div>
            </Card>
          )}

          {/* 3. Conteúdo */}
          <Card className="p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-bold text-ink">3 · Mensagem</h2>
              <div className="flex w-full rounded-lg border border-line p-0.5 text-xs font-semibold sm:w-auto">
                <button
                  type="button"
                  className={`flex min-h-11 min-w-0 flex-1 basis-0 items-center justify-center rounded-md px-1.5 text-center leading-tight sm:flex-none sm:basis-auto sm:whitespace-nowrap sm:px-3 ${mode === 'template' ? 'bg-primary text-white' : 'text-muted'}`}
                  onClick={() => changeMode('template')}
                >
                  Template + Produto
                </button>
                <button
                  type="button"
                  className={`flex min-h-11 min-w-0 flex-1 basis-0 items-center justify-center rounded-md px-1.5 text-center leading-tight sm:flex-none sm:basis-auto sm:whitespace-nowrap sm:px-3 ${mode === 'free' ? 'bg-primary text-white' : 'text-muted'}`}
                  onClick={() => changeMode('free')}
                >
                  Texto livre
                </button>
                <button
                  type="button"
                  className={`flex min-h-11 min-w-0 flex-1 basis-0 items-center justify-center rounded-md px-1.5 text-center leading-tight sm:flex-none sm:basis-auto sm:whitespace-nowrap sm:px-3 ${mode === 'coupon' ? 'bg-primary text-white' : 'text-muted'}`}
                  onClick={() => changeMode('coupon')}
                >
                  Somente cupom
                </button>
              </div>
            </div>

            {mode === 'template' ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="composer-template">
                      Template
                    </label>
                  <Select
                    id="composer-template"
                    className="w-full"
                    value={templateId}
                    onChange={(value) => setTemplateId(value)}
                    placeholder="Selecione..."
                    options={activeTemplates.map((template) => ({
                      value: template.templateId,
                      label: `${template.name}${template.marketplace ? ` · ${MARKETPLACE_LABELS[template.marketplace]}` : ''}`,
                    }))}
                  />
                  {activeTemplates.length === 0 && (
                    <p className="mt-1.5 text-xs text-muted">
                      Crie templates em{' '}
                      <a href="/settings/templates" className="font-semibold text-primary">Configurações → Templates</a>.
                    </p>
                  )}

                  {/* Demonstração do template selecionado (retorno visual) */}
                  {selectedTemplate && (
                    <div className="mt-2 rounded-lg border border-line bg-canvas p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                          Demonstração do template
                        </span>
                        {selectedTemplate.marketplace && (
                          <Badge variant="info">{MARKETPLACE_LABELS[selectedTemplate.marketplace]}</Badge>
                        )}
                        {selectedTemplate.isSystem ? (
                          <Badge variant="success">padrão</Badge>
                        ) : selectedTemplate.isPublic ? (
                          <Badge variant="info">público</Badge>
                        ) : (
                          <Badge variant="neutral">privado</Badge>
                        )}
                      </div>
                      <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ink">
                        {sampleRender(selectedTemplate.content)}
                      </pre>
                      <p className="mt-2 text-[11px] text-muted">
                        Exemplo com valores ilustrativos. As variáveis{' '}
                        <code className="rounded bg-surface px-1">{'{{product.*}}'}</code> viram os dados reais do produto
                        no disparo — use <strong>Gerar preview</strong> para ver a mensagem final.
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="composer-product">
                    Produto
                  </label>
                  <Select
                    id="composer-product"
                    className="w-full"
                    value={productId}
                    onChange={(value) => {
                      setProductId(value)
                      setCouponId(undefined)
                      setPreview(null)
                    }}
                    placeholder="Selecione..."
                    options={(productsData?.items ?? []).map((product) => ({
                      value: product.productId,
                      label: `${product.title} · ${MARKETPLACE_LABELS[product.marketplace]}`,
                    }))}
                  />
                </div>
              </div>
              {productId ? (
                <>
                  <div className="mt-4">
                    <CouponPicker
                      productId={productId}
                      value={couponId}
                      onChange={(value) => {
                        setCouponId(value)
                        setPreview(null)
                      }}
                    />
                  </div>
                  <div className="mt-4">
                    <SendFormatField value={sendFormat} onChange={setSendFormat} />
                  </div>
                </>
              ) : null}
              </>
            ) : mode === 'free' ? (
              <div className="space-y-3">
                <textarea
                  rows={7}
                  placeholder="Escreva a mensagem (variáveis {{product.*}} não se aplicam ao texto livre)..."
                  className="w-full rounded-lg border border-line-strong bg-surface p-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  value={freeContent}
                  onChange={(event) => setFreeContent(event.target.value)}
                />
                <InputField
                  label="URL da imagem (opcional)"
                  placeholder="https://exemplo.com/imagem.jpg"
                  hint="Link direto de imagem (.jpg ou .png). Ela vai junto com o texto."
                  value={freeImageUrl}
                  onChange={(event) => setFreeImageUrl(event.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {couponsLoading ? (
                  <Skeleton className="h-11" />
                ) : activeCoupons.length === 0 ? (
                  <EmptyState
                    icon={TicketPercent}
                    title="Nenhum cupom ativo"
                    description="Cadastre um cupom para enviar somente cupom."
                    action={
                      <Link to="/coupons">
                        <Button className="h-11">Cadastrar cupom</Button>
                      </Link>
                    }
                    className="py-6"
                  />
                ) : (
                  <Select
                    label="Cupom"
                    className="w-full"
                    value={effectiveCouponOnlyId}
                    onChange={(value) => {
                      setCouponOnlyId(value)
                      setPreview(null)
                    }}
                    placeholder="Selecione..."
                    options={activeCoupons.map((coupon) => ({
                      value: coupon.couponId,
                      label: `${coupon.name} · ${MARKETPLACE_LABELS[coupon.marketplace]} · ${formatCouponBenefit(coupon)}`,
                      ...(coupon.status === 'scheduled' ? { hint: 'Agendado: use Agendar disparo' } : {}),
                    }))}
                  />
                )}
                <p className="text-xs text-muted">
                  A mensagem usa os dados do cupom. O nome interno não aparece.
                </p>
              </div>
            )}

            {mode === 'template' && customFields.length > 0 && (
              <div className="mt-3 space-y-3 rounded-lg border border-line bg-canvas p-3">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Campos personalizados do template
                </span>
                {customFields.map((field) => (
                  <InputField
                    key={field}
                    label={field}
                    placeholder={`Valor para {{custom.${field}}}`}
                    value={customValues[field] ?? ''}
                    onChange={(event) =>
                      setCustomValues((current) => ({ ...current, [field]: event.target.value }))
                    }
                  />
                ))}
                <p className="text-[11px] text-muted">
                  Valores usados via{' '}
                  <code className="rounded bg-surface px-1">{'{{custom.*}}'}</code> no template.
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={Boolean(validationError) || previewMutation.isPending}
                onClick={() => previewMutation.mutate()}
              >
                <Eye className="size-4" aria-hidden />
                Gerar preview
              </Button>
            </div>
          </Card>
        </div>

        {/* Coluna direita: preview + ações */}
        <div className="space-y-6 lg:sticky lg:top-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">Preview</h2>
              {preview && (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="flex items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-primary"
                >
                  <Maximize2 className="size-3.5" aria-hidden />
                  Ampliar
                </button>
              )}
            </div>
            {preview ? (
              <div className="rounded-lg bg-[#ECE5DD] p-3">
                <PreviewBubble text={preview} image={previewImage} />
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-xs text-muted">
                Gere o preview para revisar a mensagem exata que os grupos receberão.
              </p>
            )}
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-bold text-ink">4 · Disparo</h2>

            <Button
              fullWidth
              disabled={Boolean(validationError)}
              onClick={() => setConfirmOpen(true)}
            >
              <Send className="size-4" aria-hidden />
              Enviar Agora
            </Button>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" aria-hidden /> ou agende <span className="h-px flex-1 bg-line" aria-hidden />
            </div>

            <DateTimeField
              label="Data e hora do disparo"
              hint="Horário de Brasília (GMT-3)"
              min={minLocalDateTime()}
              value={scheduleAt}
              onChange={(event) => setScheduleAt(event.target.value)}
            />
            <Button
              fullWidth
              variant="outline"
              disabled={Boolean(validationError) || !scheduleAt || schedule.isPending}
              loading={schedule.isPending}
              onClick={() => schedule.mutate()}
            >
              <CalendarClock className="size-4" aria-hidden />
              Agendar Disparo
            </Button>

            {validationError && <p className="text-xs font-medium text-warning">{validationError}</p>}
          </Card>
        </div>
      </div>

      {/* Confirmação explícita (spec §11: bulk send exige confirmação) */}
      <Modal
        open={confirmOpen}
        title="Confirmar envio imediato"
        description="A mensagem começará a ser enviada imediatamente."
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-3 text-sm text-ink">
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs font-medium text-ink">
            ⚠️ Atenção: o envio começará imediatamente para{' '}
            <strong>{onlyActiveGroups ? targetGroups.length : effectiveGroupIds.length} grupo(s)</strong> da conta
            selecionada.
            {groupsPerSend > 0 && (
              <PlanLimitInline
                className="mt-1"
                label="Limite do plano"
                used={onlyActiveGroups ? targetGroups.length : effectiveGroupIds.length}
                limit={groupsPerSend}
                unit="grupos por envio"
              />
            )}
          </div>
          {preview && (
            <div className="max-h-48 overflow-y-auto rounded-lg bg-[#ECE5DD] p-3">
              <PreviewBubble text={preview} image={previewImage} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button loading={send.isPending} onClick={() => send.mutate()}>
              <Zap className="size-4" aria-hidden />
              Confirmar envio
            </Button>
          </div>
        </div>
      </Modal>

      {/* Preview ampliado (modal) para ver a mensagem completa */}
      <Modal
        open={previewOpen}
        title="Preview da mensagem"
        description="Como os grupos vão receber."
        onClose={() => setPreviewOpen(false)}
      >
        <div className="rounded-lg bg-[#ECE5DD] p-4">
          {preview && <PreviewBubble text={preview} image={previewImage} large />}
        </div>
      </Modal>
    </div>
  )
}
