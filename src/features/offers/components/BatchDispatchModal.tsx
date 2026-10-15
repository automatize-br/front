import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Info, Send, Shuffle, Zap } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import DateTimeField from '../../../components/ui/DateTimeField.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

type TargetMode = 'all' | 'selected'
type WhenMode = 'now' | 'scheduled' | 'random'

function dayKeyFromOffset(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function minLocalDateTime(): string {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
  return date.toISOString().slice(0, 16)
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

export default function BatchDispatchModal({
  productIds,
  onClose,
}: {
  productIds: string[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [mode, setMode] = useState<TargetMode>('all')
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])
  const [when, setWhen] = useState<WhenMode>('now')
  const [scheduleAt, setScheduleAt] = useState('')
  const [windowFrom, setWindowFrom] = useState('06:00')
  const [windowTo, setWindowTo] = useState('18:00')
  const validWindow = /^\d{2}:\d{2}$/.test(windowFrom) && /^\d{2}:\d{2}$/.test(windowTo) && windowFrom < windowTo
  // Recalcula a cada render (o modal pode cruzar o fim da janela aberto)
  const canToday = canDispatchToday(validWindow ? windowTo : '18:00')
  const [day, setDay] = useState<'today' | 'tomorrow'>(canToday ? 'today' : 'tomorrow')
  // Se "hoje" saiu da janela com o modal aberto, o efetivo vira "Amanhã"
  const effectiveDay = day === 'today' && !canToday ? 'tomorrow' : day
  const [minDateTime] = useState(minLocalDateTime)
  // Seed estável do modal (uma vez): a prévia e o envio aleatório usam a mesma → horários iguais.
  const seedRef = useRef<string | null>(null)
  seedRef.current ??= randomSeed()
  const seed = seedRef.current

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const activeTemplates = (templates ?? []).filter((template) => template.active)

  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const effectiveTemplate = templateId || activeTemplates[0]?.templateId || ''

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
  const invalidWindow = when === 'random' && !validWindow
  const blocked = noTarget || overLimit || missingSchedule || invalidWindow

  const previewEnabled =
    Boolean(effectiveAccount) &&
    productIds.length > 0 &&
    ((when === 'random' && validWindow) || (when === 'scheduled' && Boolean(scheduleAt)))
  const { data: preview } = useQuery({
    queryKey: [
      'batch-preview',
      effectiveAccount,
      effectiveTemplate,
      productIds.join(','),
      mode === 'all' ? 'all' : selectedGroupIds.join(','),
      when,
      scheduleAt,
      effectiveDay,
      windowFrom,
      windowTo,
    ],
    queryFn: () =>
      messageApi.previewBatch({
        whatsappAccountId: effectiveAccount,
        ...(effectiveTemplate ? { templateId: effectiveTemplate } : {}),
        productIds,
        ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
        mode: when,
        ...(when === 'scheduled' ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
        ...(when === 'random'
          ? { day: dayKeyFromOffset(effectiveDay === 'today' ? 0 : 1), seed, windowFrom, windowTo }
          : {}),
      }),
    enabled: previewEnabled,
    retry: false,
  })

  const dispatch = useMutation({
    mutationFn: () =>
      messageApi.dispatchBatch({
        whatsappAccountId: effectiveAccount,
        ...(effectiveTemplate ? { templateId: effectiveTemplate } : {}),
        productIds,
        ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
        mode: when,
        ...(when === 'scheduled' ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
        ...(when === 'random'
          ? {
              day: dayKeyFromOffset(effectiveDay === 'today' ? 0 : 1),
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
    onError: (error) => toast.error(toApiError(error).message),
  })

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
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="bd-account">Conta</label>
              <select
                id="bd-account"
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={effectiveAccount}
                onChange={(event) => {
                  setAccountId(event.target.value)
                  setSelectedGroupIds([])
                }}
              >
                {connected.map((account) => (
                  <option key={account.whatsappAccountId} value={account.whatsappAccountId}>
                    {account.displayName || account.instanceName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="bd-template">Template</label>
              <select
                id="bd-template"
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={effectiveTemplate}
                onChange={(event) => setTemplateId(event.target.value)}
              >
                {activeTemplates.map((template) => (
                  <option key={template.templateId} value={template.templateId}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-line p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <CalendarClock className="size-4 text-primary" aria-hidden />
              Quando enviar
            </h3>
            <div role="radiogroup" aria-label="Quando enviar" className="mt-2 grid gap-2 sm:grid-cols-3">
              {(
                [
                  { value: 'now', label: 'Agora', icon: Zap },
                  { value: 'scheduled', label: 'Horário marcado', icon: Send },
                  { value: 'random', label: 'Aleatório', icon: Shuffle },
                ] as const
              ).map((option) => {
                const Icon = option.icon
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${when === option.value ? 'border-primary bg-primary/5' : 'border-line'}`}
                  >
                    <input type="radio" name="bd-when" checked={when === option.value} onChange={() => setWhen(option.value)} />
                    <Icon className="size-4 text-primary" aria-hidden />
                    {option.label}
                  </label>
                )
              })}
            </div>

            {when === 'scheduled' ? (
              <div className="mt-3">
                <DateTimeField
                  value={scheduleAt}
                  min={minDateTime}
                  onChange={(event) => setScheduleAt(event.target.value)}
                  aria-label="Data e hora do envio"
                  hint="Horário de Brasília (GMT-3)"
                />
              </div>
            ) : null}

            {when === 'random' ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(['today', 'tomorrow'] as const).map((option) => {
                  const disabled = option === 'today' && !canToday
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={effectiveDay === option}
                      disabled={disabled}
                      onClick={() => setDay(option)}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                        effectiveDay === option ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
                      }`}
                    >
                      {option === 'today' ? 'Hoje' : 'Amanhã'}
                    </button>
                  )
                })}
                <div className="flex items-center gap-2 sm:ml-auto">
                  <label className="flex items-center gap-1.5 text-sm text-muted" htmlFor="bd-window-from">
                    De
                    <input
                      id="bd-window-from"
                      type="time"
                      value={windowFrom}
                      onChange={(event) => setWindowFrom(event.target.value)}
                      className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-sm text-muted" htmlFor="bd-window-to">
                    Até
                    <input
                      id="bd-window-to"
                      type="time"
                      value={windowTo}
                      onChange={(event) => setWindowTo(event.target.value)}
                      className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            ) : null}

            <p className="mt-2 flex items-start gap-2 text-[11px] text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {when === 'now'
                ? 'As ofertas serão disparadas imediatamente.'
                : when === 'scheduled'
                  ? 'Todas as ofertas serão enviadas no horário marcado (Brasília).'
                  : `Cada oferta recebe um horário sorteado entre ${windowFrom || '--:--'} e ${windowTo || '--:--'} (Brasília).`}
            </p>
          </div>

          {preview && previewEnabled && preview.times.length > 0 ? (
            <div className="rounded-lg bg-hover/60 px-3 py-2 text-[11px] text-muted">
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

          <div className="rounded-lg border border-line p-4">
            <h3 className="text-sm font-bold text-ink">Enviar para</h3>
            <div role="radiogroup" aria-label="Enviar para" className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${mode === 'all' ? 'border-primary bg-primary/5' : 'border-line'}`}>
                <input type="radio" name="bd-target" checked={mode === 'all'} onChange={() => setMode('all')} />
                Todos os grupos ativos
              </label>
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${mode === 'selected' ? 'border-primary bg-primary/5' : 'border-line'}`}>
                <input type="radio" name="bd-target" checked={mode === 'selected'} onChange={() => setMode('selected')} />
                Escolher grupos
              </label>
            </div>
            {mode === 'selected' ? (
              <div role="group" aria-label="Grupos" className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1">
                {activeGroups.length === 0 ? (
                  <p className="text-xs text-muted">Nenhum grupo ativo com "Enviar Ofertas".</p>
                ) : (
                  activeGroups.map((group) => (
                    <label key={group.groupId} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-hover">
                      <input
                        type="checkbox"
                        checked={selectedGroupIds.includes(group.groupId)}
                        onChange={() =>
                          setSelectedGroupIds((current) =>
                            current.includes(group.groupId) ? current.filter((id) => id !== group.groupId) : [...current, group.groupId],
                          )
                        }
                      />
                      <span className="min-w-0 flex-1 truncate">{group.name}</span>
                    </label>
                  ))
                )}
              </div>
            ) : null}
          </div>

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

          <p className="text-right text-xs text-muted">
            {productIds.length} oferta(s) → {mode === 'all' ? 'todos os grupos ativos' : `${selectedGroupIds.length} grupo(s)`}
          </p>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button loading={dispatch.isPending} disabled={blocked} onClick={() => dispatch.mutate()}>
              <Send className="size-4" aria-hidden />
              {when === 'now' ? 'Enviar agora' : 'Agendar'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
