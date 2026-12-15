import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AtSign, CalendarClock, Check, CircleDot, Clock, Info, Send, Shuffle, TicketPercent, Zap } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import DatePicker from '../../../components/ui/DatePicker.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import TemplateRotationField from '../../templates/components/TemplateRotationField.tsx'
import SendFormatField from '../../messages/components/SendFormatField.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { TemplateRotation } from '../../../types/autoOffer.ts'
import type { SendFormat } from '../../../types/message.ts'

type TargetMode = 'all' | 'selected'
type WhenMode = 'now' | 'scheduled' | 'random'

const WHEN_OPTIONS = [
  { value: 'now', label: 'Agora', icon: Zap },
  { value: 'scheduled', label: 'Agendar', icon: CalendarClock },
  { value: 'random', label: 'Aleatório', icon: Shuffle },
] as const

function dayKeyFromOffset(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function formatDayKey(key: string): string {
  const [year, month, day] = key.split('-')
  return year && month && day ? `${day}/${month}/${year}` : '--/--'
}

function nextFullHour(): { day: string; time: string } {
  const date = new Date()
  date.setHours(date.getHours() + 1, 0, 0, 0)
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:00`,
  }
}

function isPastLocal(localDateTime: string): boolean {
  return new Date(localDateTime).getTime() <= Date.now()
}

function canDispatchToday(windowTo: string): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (type: string): number => Number(parts.find((part) => part.type === type)?.value ?? '0')
  return get('hour') * 60 + get('minute') + 2 <= toMinutes(windowTo) - 1
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return (hours ?? 0) * 60 + (minutes ?? 0)
}

function formatTimeInSp(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

function randomSeed(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function TimeInput({
  label,
  ariaLabel,
  value,
  onChange,
}: {
  label: string
  ariaLabel: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">
        {label}
      </span>
      <input
        type="time"
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-2 text-sm text-ink [color-scheme:light] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:[color-scheme:dark]"
      />
    </div>
  )
}

export default function BatchDispatchModal({
  productIds,
  onClose,
}: {
  productIds: string[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const [templateIds, setTemplateIds] = useState<string[]>([])
  const [templateRotation, setTemplateRotation] = useState<TemplateRotation>('sequence')
  const [sendFormat, setSendFormat] = useState<SendFormat>('link_preview')
  const [mode, setMode] = useState<TargetMode>('all')
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])
  const [mentionAll, setMentionAll] = useState(false)
  const [postToGroupStatus, setPostToGroupStatus] = useState(false)
  const [includeCoupons, setIncludeCoupons] = useState(true)
  const [when, setWhen] = useState<WhenMode>('now')
  // Sugestão inicial do "Agendar": próxima hora cheia (o envio usa o relógio local, como antes)
  const [initialSchedule] = useState(nextFullHour)
  const [scheduleDay, setScheduleDay] = useState(initialSchedule.day)
  const [scheduleTime, setScheduleTime] = useState(initialSchedule.time)
  const [windowFrom, setWindowFrom] = useState('06:00')
  const [windowTo, setWindowTo] = useState('18:00')
  const scheduleAt = scheduleDay && scheduleTime ? `${scheduleDay}T${scheduleTime}` : ''
  const validWindow = /^\d{2}:\d{2}$/.test(windowFrom) && /^\d{2}:\d{2}$/.test(windowTo) && windowFrom < windowTo
  // Recalcula a cada render (o modal pode cruzar o fim da janela aberto)
  const canToday = canDispatchToday(validWindow ? windowTo : '18:00')
  const minDayKey = dayKeyFromOffset(canToday ? 0 : 1)
  const maxDayKey = dayKeyFromOffset(365)
  const todayKey = dayKeyFromOffset(0)
  const [dayKey, setDayKey] = useState(() => dayKeyFromOffset(canToday ? 0 : 1))
  // Dia passado (ou "hoje" que saiu da janela com o modal aberto) → usa o 1º dia válido
  const effectiveDayKey = dayKey && dayKey < minDayKey ? minDayKey : dayKey
  const missingDay = when === 'random' && !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDayKey)
  // Seed estável do modal (uma vez): a prévia e o envio aleatório usam a mesma → horários iguais.
  const seedRef = useRef<string | null>(null)
  seedRef.current ??= randomSeed()
  const seed = seedRef.current

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const activeTemplates = (templates ?? []).filter((template) => template.active)
  const templatesInitialized = useRef(false)

  useEffect(() => {
    if (templatesInitialized.current || activeTemplates.length === 0) return
    templatesInitialized.current = true
    setTemplateIds([activeTemplates[0]!.templateId])
  }, [activeTemplates])

  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const primaryTemplateId = templateIds[0] ?? ''
  const templatePayload = primaryTemplateId
    ? { templateId: primaryTemplateId, templateIds, templateRotation }
    : {}

  const { data: groupsData } = useQuery({
    queryKey: ['groups', effectiveAccount, 'sending'],
    queryFn: () => groupApi.list({ whatsappAccountId: effectiveAccount, status: 'ACTIVE', sendOffers: true, limit: 100 }),
    enabled: Boolean(effectiveAccount) && mode === 'selected',
  })
  const { data: groupStats } = useQuery({ queryKey: ['group-stats'], queryFn: groupApi.stats })
  const activeGroups = useMemo(() => groupsData?.items ?? [], [groupsData])
  const sendingLimit = groupStats?.sendingLimit ?? null

  const noTarget = mode === 'selected' && selectedGroupIds.length === 0
  const overLimit = mode === 'selected' && sendingLimit !== null && selectedGroupIds.length > sendingLimit
  const missingSchedule = when === 'scheduled' && !scheduleAt
  // Horário de hoje que já passou (o calendário só barra o dia, não a hora)
  const pastSchedule = when === 'scheduled' && Boolean(scheduleAt) && isPastLocal(scheduleAt)
  const invalidWindow = when === 'random' && !validWindow
  const blocked = noTarget || overLimit || missingSchedule || pastSchedule || invalidWindow || missingDay

  const previewEnabled =
    Boolean(effectiveAccount) &&
    productIds.length > 0 &&
    ((when === 'random' && validWindow && !missingDay) || (when === 'scheduled' && Boolean(scheduleAt) && !pastSchedule))
  const { data: preview } = useQuery({
    queryKey: [
      'batch-preview',
      effectiveAccount,
      templateIds.join(','),
      templateRotation,
      productIds.join(','),
      mode === 'all' ? 'all' : selectedGroupIds.join(','),
      when,
      scheduleAt,
      effectiveDayKey,
      windowFrom,
      windowTo,
    ],
    queryFn: () =>
      messageApi.previewBatch({
        whatsappAccountId: effectiveAccount,
        sendFormat,
        ...templatePayload,
        productIds,
        ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
        mode: when,
        ...(when === 'scheduled' ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
        ...(when === 'random'
          ? { day: effectiveDayKey, seed, windowFrom, windowTo }
          : {}),
      }),
    enabled: previewEnabled,
    retry: false,
  })

  const dispatch = useMutation({
    mutationFn: () =>
      messageApi.dispatchBatch({
        whatsappAccountId: effectiveAccount,
        sendFormat,
        ...templatePayload,
        productIds,
        ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
        ...(mentionAll ? { mentionAll: true } : {}),
        ...(postToGroupStatus ? { postToGroupStatus: true } : {}),
        ...(includeCoupons ? {} : { withoutCoupons: true }),
        mode: when,
        ...(when === 'scheduled' ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
        ...(when === 'random'
          ? {
              day: effectiveDayKey,
              seed,
              windowFrom,
              windowTo,
              ...(typeof preview?.windowStart === 'number' ? { windowStart: preview.windowStart } : {}),
            }
          : {}),
      }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['schedules'] })
      void queryClient.invalidateQueries({ queryKey: ['messages'] })
      const label = result.mode === 'now' ? 'enviada(s)' : 'agendada(s)'
      // No imediato a unidade é a ENTREGA (oferta × grupo); no marcado é a oferta.
      const unit = result.mode === 'now' ? 'entrega(s)' : 'oferta(s)'
      const okCount =
        result.mode === 'now'
          ? result.messages.reduce((total, message) => total + (message.summary?.sent ?? (message.status === 'SENT' ? 1 : 0)), 0)
          : result.messages.length
      // Falhas no imediato: ofertas que não viraram mensagem + entregas bloqueadas/falhas
      const failedExecutions = result.messages.reduce((total, message) => total + (message.summary?.failed ?? 0), 0)
      const failCount = result.failed.length + (result.mode === 'now' ? failedExecutions : 0)
      const failNote = failCount > 0 ? ` · ${failCount} falha(s)` : ''
      if (failCount > 0) toast.warning(`${okCount} ${unit} ${label}${failNote}.`)
      else toast.success(`${okCount} ${unit} ${label}!`)
      onClose()
    },
    onError: (error) => {
      const apiError = toApiError(error)
      // TIMEOUT/REDE em lote: o servidor pode ter concluído o agendamento
      // (com 20 ofertas × N grupos a resposta passa dos 30s). Não mostramos
      // "erro": atualizamos a lista e pedimos para conferir em Próximos envios.
      const uncertain =
        apiError.code === 'ECONNABORTED' ||
        apiError.status === 0 ||
        apiError.status === 408 ||
        apiError.status === 502 ||
        apiError.status === 504 ||
        /timeout|timed out/i.test(apiError.message)
      if (uncertain) {
        void queryClient.invalidateQueries({ queryKey: ['schedules'] })
        void queryClient.invalidateQueries({ queryKey: ['messages'] })
        toast.info('As ofertas podem ter sido agendadas. Confira em “Próximos envios” em instantes.', {
          duration: 8_000,
        })
        onClose()
        return
      }
      toast.error(apiError.message)
    },
  })

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((current) =>
      current.includes(groupId) ? current.filter((id) => id !== groupId) : [...current, groupId],
    )
  }

  const missing =
    connected.length === 0
      ? { text: 'Conecte uma instância WhatsApp primeiro.', href: '/whatsapp', label: 'Ir para WhatsApp' }
      : activeTemplates.length === 0
        ? { text: 'Crie um template de mensagem primeiro.', href: '/settings/templates', label: 'Ir para Templates' }
        : null

  return (
    <Modal
      open
      title="Enviar ofertas"
      description={`${productIds.length} oferta(s) selecionada(s).`}
      onClose={onClose}
      className="max-w-xl"
    >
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
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id="bd-account"
              label="Conta WhatsApp"
              className="w-full"
              value={effectiveAccount}
              onChange={(value) => {
                setAccountId(value)
                setSelectedGroupIds([])
              }}
              options={connected.map((account) => ({
                value: account.whatsappAccountId,
                label: account.displayName || account.instanceName,
              }))}
            />
          </div>

          <TemplateRotationField
            templates={activeTemplates}
            selected={templateIds}
            onSelectedChange={setTemplateIds}
            rotation={templateRotation}
            onRotationChange={setTemplateRotation}
            label="Modelos da mensagem"
            placeholder="Escolha ao menos um modelo"
          />

          <SendFormatField value={sendFormat} onChange={setSendFormat} />

          <div>
            <h3 className="text-sm font-semibold text-ink">Grupos de destino</h3>
            <div role="radiogroup" aria-label="Grupos de destino" className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'all', label: 'Todos os grupos ativos' },
                  { value: 'selected', label: 'Escolher grupos' },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === option.value}
                  onClick={() => setMode(option.value)}
                  className={`flex min-h-11 items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-medium leading-tight transition-colors ${
                    mode === option.value
                      ? 'border-primary bg-primary/5 text-ink'
                      : 'border-line text-muted hover:bg-hover'
                  }`}
                >
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                      mode === option.value ? 'border-primary' : 'border-line-strong'
                    }`}
                  >
                    {mode === option.value ? <span className="size-2 rounded-full bg-primary" /> : null}
                  </span>
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              {mode === 'all'
                ? 'Envia para todos os grupos com Enviar Ofertas ativo'
                : `${selectedGroupIds.length} grupo(s) selecionado(s)`}
            </p>

            {mode === 'selected' ? (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-line divide-y divide-line">
                {activeGroups.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted">Nenhum grupo ativo com "Enviar Ofertas".</p>
                ) : (
                  activeGroups.map((group) => {
                    const checked = selectedGroupIds.includes(group.groupId)
                    return (
                      <button
                        key={group.groupId}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleGroup(group.groupId)}
                        className="flex min-h-11 w-full items-center gap-3 px-3 text-left transition-colors hover:bg-hover"
                      >
                        <span
                          className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border ${
                            checked ? 'border-primary bg-primary' : 'border-line-strong'
                          }`}
                        >
                          {checked ? <Check className="size-3 text-white" aria-hidden /> : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-ink">{group.name}</span>
                        <span className="shrink-0 text-xs text-muted">{group.participantCount} membros</span>
                      </button>
                    )
                  })
                )}
              </div>
            ) : null}
          </div>

          <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <AtSign className="size-4 text-primary" aria-hidden />
                <span className="text-sm font-medium text-ink">Mencionar todos</span>
              </div>
              <p className="mt-0.5 text-xs text-muted">Marca todos os membros do grupo na mensagem</p>
            </div>
            <Toggle checked={mentionAll} onChange={setMentionAll} label="Mencionar todos os membros" />
          </div>

          <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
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

          <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <TicketPercent className="size-4 text-primary" aria-hidden />
                <span className="text-sm font-medium text-ink">Incluir cupons compatíveis</span>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Cada oferta leva o melhor cupom compatível, quando houver.
              </p>
            </div>
            <Toggle
              checked={includeCoupons}
              onChange={setIncludeCoupons}
              label="Incluir cupons compatíveis"
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Quando enviar</h3>
            <div role="radiogroup" aria-label="Quando enviar" className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-canvas p-1">
              {WHEN_OPTIONS.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={when === option.value}
                    onClick={() => setWhen(option.value)}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-md text-sm transition-colors ${
                      when === option.value
                        ? 'bg-surface font-semibold text-ink shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                    {option.label}
                  </button>
                )
              })}
            </div>

            {when === 'scheduled' ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_140px]">
                <DatePicker
                  aria-label="Dia do envio"
                  value={scheduleDay}
                  min={todayKey}
                  onChange={setScheduleDay}
                />
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    type="time"
                    aria-label="Hora do envio"
                    value={scheduleTime}
                    onChange={(event) => setScheduleTime(event.target.value)}
                    className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-sm text-ink [color-scheme:light] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:[color-scheme:dark]"
                  />
                </div>
              </div>
            ) : null}

            {when === 'random' ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <DatePicker
                  aria-label="Dia do envio"
                  value={effectiveDayKey}
                  min={minDayKey}
                  max={maxDayKey}
                  onChange={setDayKey}
                />
                <div className="grid grid-cols-2 gap-2 sm:contents">
                  <TimeInput
                    label="De"
                    ariaLabel="Horário inicial"
                    value={windowFrom}
                    onChange={setWindowFrom}
                  />
                  <TimeInput
                    label="Até"
                    ariaLabel="Horário final"
                    value={windowTo}
                    onChange={setWindowTo}
                  />
                </div>
              </div>
            ) : null}

            <p className="mt-2 flex items-start gap-2 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {when === 'now'
                ? 'As ofertas serão disparadas imediatamente.'
                : when === 'scheduled'
                  ? 'Todas as ofertas serão enviadas no horário marcado (Brasília).'
                  : `Cada oferta recebe um horário sorteado entre ${windowFrom || '--:--'} e ${windowTo || '--:--'} do dia ${formatDayKey(effectiveDayKey)} (Brasília).`}
            </p>
          </div>

          {preview && previewEnabled && preview.times.length > 0 ? (
            <div className="rounded-lg bg-hover/60 px-3 py-2 text-xs text-muted">
              <span className="font-semibold text-ink">Horários previstos ({preview.times.length}):</span>{' '}
              {(() => {
                const unique = [...new Set(preview.times.map((time) => formatTimeInSp(time.scheduledAt)))]
                // Lote marcado (sem intervalo): todas no MESMO horário → mostra uma vez.
                if (unique.length === 1) {
                  return `${unique[0]} (${preview.times.length} ${preview.times.length > 1 ? 'ofertas' : 'oferta'})`
                }
                return `${unique.slice(0, 6).join(' · ')}${unique.length > 6 ? ` · +${unique.length - 6}` : ''}`
              })()}
            </div>
          ) : null}

          {overLimit || invalidWindow || missingSchedule || pastSchedule || missingDay ? (
            <div className="space-y-2">
              {overLimit ? (
                <p aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                  Você selecionou {selectedGroupIds.length} grupos, mas seu plano envia até {sendingLimit}. Reduza a seleção.
                </p>
              ) : null}
              {invalidWindow ? (
                <p aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                  O horário "De" precisa ser antes do "Até".
                </p>
              ) : null}
              {missingSchedule ? (
                <p aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                  Escolha a data e a hora do envio marcado.
                </p>
              ) : null}
              {pastSchedule ? (
                <p aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                  Escolha um horário no futuro.
                </p>
              ) : null}
              {missingDay ? (
                <p aria-live="polite" className="rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                  Escolha o dia do envio aleatório.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 flex-1 text-xs text-muted">
              {productIds.length} oferta(s) →{' '}
              {mode === 'all' ? 'todos os grupos ativos' : `${selectedGroupIds.length} grupo(s)`}
              {mentionAll ? ' · mencionando todos' : ''}
              {postToGroupStatus ? ' · também no status' : ''}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button variant="ghost" className="flex-1 whitespace-nowrap sm:flex-none" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                className="flex-1 whitespace-nowrap sm:flex-none"
                loading={dispatch.isPending}
                disabled={blocked}
                onClick={() => dispatch.mutate()}
              >
                {dispatch.isPending ? null : <Send className="size-4" aria-hidden />}
                {when === 'now' ? 'Enviar agora' : when === 'scheduled' ? 'Agendar envio' : 'Agendar aleatório'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
