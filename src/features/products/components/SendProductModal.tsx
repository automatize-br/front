import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AtSign, CalendarClock, CircleDot, ListChecks, Search, Send, Users, Zap } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import DateTimeField from '../../../components/ui/DateTimeField.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import SendFormatField from '../../messages/components/SendFormatField.tsx'
import CouponPicker, { useResolvedCoupon } from '../../coupons/components/CouponPicker.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { parseQuotaErrorDetails } from '../../messages/helpers/quotaError.ts'
import type { QuotaErrorDetails } from '../../messages/helpers/quotaError.ts'
import type { IProduct } from '../../../types/product.ts'
import type { IMessageTargetPreview, SendFormat } from '../../../types/message.ts'

// ============================================================================
// SendProductModal — envio/agendamento de uma oferta. Permite escolher o
// destino: TODOS os grupos ativos (com "Enviar Ofertas") ou GRUPOS específicos.
// Compartilhado entre "Explorar ofertas" (O1), "Minhas ofertas" (O2) e a
// garimpagem (Plataformas → Ajuda).
// ============================================================================

type TargetMode = 'all' | 'selected'

export default function SendProductModal({ product, onClose }: { product: IProduct; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [mode, setMode] = useState<TargetMode>('all')
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])
  const [groupSearch, setGroupSearch] = useState('')
  const [ignoreGuards, setIgnoreGuards] = useState(false)
  const [mentionAll, setMentionAll] = useState(false)
  const [postToGroupStatus, setPostToGroupStatus] = useState(false)
  const [couponId, setCouponId] = useState<string | null | undefined>(undefined)
  const [sendFormat, setSendFormat] = useState<SendFormat>('link_preview')
  const [eligibility, setEligibility] = useState<IMessageTargetPreview | null>(null)
  const [quotaError, setQuotaError] = useState<QuotaErrorDetails | null>(null)
  const [minDateTime] = useState(() =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  )

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const activeTemplates = (templates ?? []).filter((template) => template.active)

  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const effectiveTemplate =
    templateId ||
    activeTemplates.find((template) => template.marketplace === product.marketplace)?.templateId ||
    activeTemplates.find((template) => template.marketplace === null)?.templateId ||
    ''

  const { data: groupsData } = useQuery({
    queryKey: ['groups', effectiveAccount, 'sending'],
    // status no SERVIDOR (o backend trunca em 100 — garante que os carregados sejam ativos)
    queryFn: () => groupApi.list({ whatsappAccountId: effectiveAccount, status: 'ACTIVE', limit: 100 }),
    enabled: Boolean(effectiveAccount),
  })
  const { data: groupStats, isPending: statsPending } = useQuery({ queryKey: ['group-stats'], queryFn: groupApi.stats })

  const activeGroups = useMemo(() => groupsData?.items ?? [], [groupsData])
  const sendingGroups = activeGroups.filter((group) => group.sendOffers)
  const filteredGroups = activeGroups.filter((group) =>
    group.name.toLowerCase().includes(groupSearch.trim().toLowerCase()),
  )
  const sendingLimit = groupStats?.sendingLimit ?? null
  const resolvedCoupon = useResolvedCoupon(product.productId, couponId)

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['messages'] })
    void queryClient.invalidateQueries({ queryKey: ['schedules'] })
  }

  function onMessageError(error: unknown) {
    const apiError = toApiError(error)
    // Cota do dia: mostra a LISTA de grupos (a API manda nome/total/limite).
    if (apiError.code === 'PLAN_LIMIT_REACHED') {
      const details = parseQuotaErrorDetails(apiError.errors)
      if (details) {
        setQuotaError(details)
        return
      }
    }
    toast.error(apiError.message)
    if (apiError.code === 'COUPON_NOT_AVAILABLE') {
      void queryClient.invalidateQueries({ queryKey: ['coupons', 'compatible', product.productId] })
    }
  }

  function toggleGroup(groupId: string) {
    setEligibility(null)
    setQuotaError(null)
    setSelectedGroupIds((current) =>
      current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId],
    )
  }

  // Destino: todos os ativos (backend filtra sendOffers) OU grupos escolhidos.
  const target = {
    ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
    ...(ignoreGuards ? { ignoreGuards: true } : {}),
    ...(mentionAll ? { mentionAll: true } : {}),
    ...(postToGroupStatus ? { postToGroupStatus: true } : {}),
  }
  const noTarget = mode === 'selected' && selectedGroupIds.length === 0
  // só avalia "sem grupos" depois que a lista de grupos carregou (evita flash)
  const allEmpty = mode === 'all' && groupsData !== undefined && sendingGroups.length === 0
  const overLimit = mode === 'selected' && sendingLimit !== null && selectedGroupIds.length > sendingLimit
  // aguarda o limite do plano antes de permitir seleção (o backend truncaria calado)
  const checkingLimit = mode === 'selected' && selectedGroupIds.length > 0 && statsPending
  const blocked = noTarget || allEmpty || overLimit || checkingLimit
  const blockReason = allEmpty
    ? 'Nenhum grupo com "Enviar Ofertas" ativo nesta conta. Ative em Grupos ou escolha grupos específicos.'
    : overLimit
      ? `Você selecionou ${selectedGroupIds.length} grupos, mas seu plano envia até ${sendingLimit}. Reduza a seleção.`
      : noTarget
        ? 'Selecione ao menos um grupo para enviar.'
        : checkingLimit
          ? 'Verificando o limite do seu plano...'
          : null

  const checkEligibility = useMutation({
    mutationFn: () =>
      messageApi.previewTargets({
        whatsappAccountId: effectiveAccount,
        ...target,
        ...resolvedCoupon,
      }),
    onSuccess: (result) => setEligibility(result),
    onError: onMessageError,
  })

  const sendNow = useMutation({
    mutationFn: () =>
      messageApi.send({
        whatsappAccountId: effectiveAccount,
        templateId: effectiveTemplate,
        productId: product.productId,
        ...target,
        ...resolvedCoupon,
        sendFormat,
      }),
    onSuccess: (message) => {
      invalidate()
      toast.success(`Produto enviado para ${message.summary.sent} grupo(s)!`)
      onClose()
    },
    onError: onMessageError,
  })

  const schedule = useMutation({
    mutationFn: () =>
      messageApi.schedule({
        whatsappAccountId: effectiveAccount,
        templateId: effectiveTemplate,
        productId: product.productId,
        ...target,
        ...resolvedCoupon,
        sendFormat,
        scheduledAt: new Date(scheduleAt).toISOString(),
      }),
    onMutate: () => setQuotaError(null),
    onSuccess: () => {
      invalidate()
      toast.success('Disparo agendado! Veja em Agendamentos.')
      onClose()
    },
    onError: onMessageError,
  })

  const missing =
    connected.length === 0
      ? { text: 'Conecte uma instância WhatsApp primeiro.', href: '/whatsapp', label: 'Ir para WhatsApp' }
      : activeTemplates.length === 0
        ? { text: 'Crie um template de mensagem primeiro.', href: '/settings/templates', label: 'Ir para Templates' }
        : null

  return (
    <Modal open title="Enviar Produto" description={product.title} onClose={onClose}>
      {missing ? (
        <div className="space-y-3 text-sm text-muted">
          <p>{missing.text}</p>
          <Link to={missing.href}>
            <Button variant="outline" fullWidth>
              {missing.label}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="send-account">Conta</label>
              <Select
                id="send-account"
                className="w-full"
                value={effectiveAccount}
                onChange={(value) => {
                  setAccountId(value)
                  setSelectedGroupIds([])
                  setEligibility(null)
                }}
                options={connected.map((account) => ({
                  value: account.whatsappAccountId,
                  label: account.displayName || account.instanceName,
                }))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="send-template">Template</label>
              <Select
                id="send-template"
                className="w-full"
                value={effectiveTemplate}
                onChange={(value) => setTemplateId(value)}
                options={activeTemplates.map((template) => ({
                  value: template.templateId,
                  label: template.name,
                }))}
              />
            </div>
          </div>

          <CouponPicker
            productId={product.productId}
            value={couponId}
            onChange={setCouponId}
          />

          <SendFormatField value={sendFormat} onChange={setSendFormat} />

          {/* Destinatários: todos os ativos OU grupos específicos */}
          <div className="rounded-lg border border-line p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Users className="size-4 text-primary" aria-hidden />
              Enviar para
            </h3>
            <div role="radiogroup" aria-label="Enviar para" className="mt-3 grid gap-2 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition-colors ${
                  mode === 'all' ? 'border-primary bg-primary/5' : 'border-line'
                }`}
              >
                <input
                  type="radio"
                  name="send-target"
                  className="mt-0.5"
                  checked={mode === 'all'}
                  onChange={() => {
                    setMode('all')
                    setEligibility(null)
                    setQuotaError(null)
                  }}
                />
                <span className="min-w-0">
                  <span className="font-semibold text-ink">Todos os grupos ativos</span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    Envia para os grupos com "Enviar Ofertas" ativo ({sendingGroups.length}).
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition-colors ${
                  mode === 'selected' ? 'border-primary bg-primary/5' : 'border-line'
                }`}
              >
                <input
                  type="radio"
                  name="send-target"
                  className="mt-0.5"
                  checked={mode === 'selected'}
                  onChange={() => {
                    setMode('selected')
                    setEligibility(null)
                    setQuotaError(null)
                  }}
                />
                <span className="min-w-0">
                  <span className="font-semibold text-ink">Escolher grupos</span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    Selecione um ou mais grupos específicos ({selectedGroupIds.length} selecionado(s)).
                  </span>
                </span>
              </label>
            </div>

            {mode === 'selected' ? (
              <div className="mt-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    aria-label="Filtrar grupos"
                    placeholder="Filtrar grupos..."
                    className="h-10 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-sm text-ink focus:border-primary focus:outline-none"
                    value={groupSearch}
                    onChange={(event) => setGroupSearch(event.target.value)}
                  />
                </div>
                {activeGroups.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">
                    Nenhum grupo ativo nesta conta. Sincronize em WhatsApp → Grupos.
                  </p>
                ) : filteredGroups.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">Nenhum grupo encontrado para "{groupSearch}".</p>
                ) : (
                  <div role="group" aria-label="Grupos" className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                    {filteredGroups.map((group) => (
                      <label
                        key={group.groupId}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-hover"
                      >
                        <input
                          type="checkbox"
                          checked={selectedGroupIds.includes(group.groupId)}
                          onChange={() => toggleGroup(group.groupId)}
                        />
                        <span className="min-w-0 flex-1 truncate">{group.name}</span>
                        <span className="shrink-0 text-[11px] text-muted">{group.participantCount} membros</span>
                      </label>
                    ))}
                  </div>
                )}
                {selectedGroupIds.length > 0 ? (
                  <button
                    type="button"
                    className="mt-2 text-[11px] font-medium text-primary hover:underline"
                    onClick={() => {
                      setSelectedGroupIds([])
                      setEligibility(null)
                    }}
                  >
                    Limpar seleção
                  </button>
                ) : null}
              </div>
            ) : null}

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

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                loading={checkEligibility.isPending}
                disabled={noTarget || allEmpty}
                onClick={() => checkEligibility.mutate()}
              >
                <ListChecks className="size-4" aria-hidden />
                Verificar destinatários
              </Button>
              {eligibility ? (
                <span aria-live="polite" className="text-[11px] text-muted">
                  {eligibility.eligibleGroupIds.length} de{' '}
                  {eligibility.eligibleGroupIds.length + eligibility.blocked.length} elegíveis agora
                  {eligibility.blocked.length > 0
                    ? ` — ${eligibility.blocked.length} bloqueado(s) por ${
                        [...new Set(eligibility.blocked.map((item) => (item.reason === 'quota' ? 'cota diária' : 'limite por hora')))].join(' / ')
                      }`
                    : ''}
                  {` · seu plano: ${eligibility.limits.perHour >= 9999 ? 'ilimitado' : eligibility.limits.perHour}/h · ${
                    eligibility.limits.dailyPerGroup >= 9999 ? 'ilimitado' : eligibility.limits.dailyPerGroup
                  }/grupo/dia`}
                </span>
              ) : null}
            </div>
          </div>

          {blockReason ? (
            <p aria-live="polite" className="flex items-center gap-1.5 rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
              <ListChecks className="size-3.5 shrink-0" aria-hidden />
              {blockReason}
            </p>
          ) : null}

          {quotaError ? (
            <div role="alert" aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] text-warning">
              <p className="font-semibold">
                Limite diário atingido{quotaError.dateLabel ? ` em ${quotaError.dateLabel}` : ''}
              </p>
              {quotaError.userTotal ? (
                <p className="mt-0.5">
                  Você já tem {quotaError.userTotal.total} de {quotaError.userTotal.limit} envios no dia.
                </p>
              ) : null}
              {quotaError.groups.length > 0 ? (
                <>
                  <p className="mt-1">Grupos sem cota:</p>
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                    {quotaError.groups.slice(0, 8).map((group) => (
                      <li key={group.groupId}>
                        {group.name} — {group.total} de {group.limit} envios
                      </li>
                    ))}
                  </ul>
                  {quotaError.groups.length > 8 ? (
                    <p className="mt-1">…e mais {quotaError.groups.length - 8} grupo(s).</p>
                  ) : null}
                </>
              ) : null}
              <p className="mt-1">
                {quotaError.hint ?? 'Escolha outro dia/horário ou reduza a quantidade de grupos.'}
              </p>
            </div>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={ignoreGuards}
              onChange={(event) => setIgnoreGuards(event.target.checked)}
            />
            Envio pontual — ignorar limites de envio (por hora / cota diária). Use com cautela.
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-line p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <CalendarClock className="size-4 text-primary" aria-hidden />
                Agendar Disparo
              </h3>
              <p className="mt-1 text-xs text-muted">
                Escolha data e hora do envio.
              </p>
              <div className="mt-3">
                <DateTimeField
                  value={scheduleAt}
                  min={minDateTime}
                  onChange={(event) => {
                    setScheduleAt(event.target.value)
                    setQuotaError(null)
                  }}
                  aria-label="Data e hora do agendamento"
                  hint="Horário de Brasília (GMT-3)"
                />
              </div>
              <Button
                fullWidth
                variant="outline"
                className="mt-3"
                disabled={!scheduleAt || blocked}
                loading={schedule.isPending}
                onClick={() => schedule.mutate()}
              >
                Agendar
              </Button>
            </div>

            <div className="rounded-lg border border-line p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Zap className="size-4 text-warning" aria-hidden />
                Enviar Agora
              </h3>
              <p className="mt-1 text-xs text-muted">
                O envio começará imediatamente.
              </p>
              {!confirming ? (
                <Button fullWidth className="mt-3" disabled={blocked} onClick={() => setConfirming(true)}>
                  <Send className="size-4" aria-hidden />
                  Enviar Agora
                </Button>
              ) : (
                <div className="mt-3 space-y-2">
                  <Button
                    fullWidth
                    variant="danger"
                    disabled={blocked}
                    loading={sendNow.isPending}
                    onClick={() => sendNow.mutate()}
                  >
                    Confirmar envio imediato
                  </Button>
                  <Button fullWidth variant="ghost" onClick={() => setConfirming(false)}>
                    Voltar
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
