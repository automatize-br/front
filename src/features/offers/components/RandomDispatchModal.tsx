import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Info, Shuffle } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

// ============================================================================
// RandomDispatchModal — disparo ALEATÓRIO: o usuário escolhe várias ofertas e o
// sistema sorteia 1 horário por oferta entre 06:00 e 18:00 e agenda.
// ============================================================================

type TargetMode = 'all' | 'selected'

function dayKeyFromOffset(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export default function RandomDispatchModal({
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
  const [day, setDay] = useState<'today' | 'tomorrow'>('tomorrow')

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const activeTemplates = (templates ?? []).filter((template) => template.active)

  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const effectiveTemplate = templateId || activeTemplates[0]?.templateId || ''

  const { data: groupsData } = useQuery({
    queryKey: ['groups', effectiveAccount, 'sending'],
    // só grupos com "Enviar Ofertas" (igual ao modo "Todos") — status no servidor
    queryFn: () => groupApi.list({ whatsappAccountId: effectiveAccount, status: 'ACTIVE', sendOffers: true, limit: 100 }),
    enabled: Boolean(effectiveAccount) && mode === 'selected',
  })
  const { data: groupStats } = useQuery({ queryKey: ['group-stats'], queryFn: groupApi.stats })
  const activeGroups = useMemo(() => groupsData?.items ?? [], [groupsData])
  const sendingLimit = groupStats?.sendingLimit ?? null

  const noTarget = mode === 'selected' && selectedGroupIds.length === 0
  const overLimit = mode === 'selected' && sendingLimit !== null && selectedGroupIds.length > sendingLimit
  const blocked = noTarget || overLimit

  const schedule = useMutation({
    mutationFn: () =>
      messageApi.scheduleRandom({
        whatsappAccountId: effectiveAccount,
        ...(effectiveTemplate ? { templateId: effectiveTemplate } : {}),
        productIds,
        ...(mode === 'all' ? { toAllActiveGroups: true } : { groupIds: selectedGroupIds }),
        day: dayKeyFromOffset(day === 'today' ? 0 : 1),
      }),
    onSuccess: (messages) => {
      void queryClient.invalidateQueries({ queryKey: ['schedules'] })
      void queryClient.invalidateQueries({ queryKey: ['messages'] })
      toast.success(`${messages.length} disparo(s) agendado(s) em horários aleatórios!`)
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
      title="Disparo aleatório"
      description={`${productIds.length} oferta(s) selecionada(s) — horários sorteados entre 06:00 e 18:00.`}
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
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="rd-account">Conta</label>
              <select
                id="rd-account"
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
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="rd-template">Template</label>
              <select
                id="rd-template"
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
              Dia do disparo
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {(['today', 'tomorrow'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={day === option}
                  onClick={() => setDay(option)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    day === option ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
                  }`}
                >
                  {option === 'today' ? 'Hoje' : 'Amanhã'}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Os horários (06:00–18:00, horário de Brasília) são sorteados para cada oferta.
            </p>
          </div>

          <div className="rounded-lg border border-line p-4">
            <h3 className="text-sm font-bold text-ink">Enviar para</h3>
            <div role="radiogroup" aria-label="Enviar para" className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${mode === 'all' ? 'border-primary bg-primary/5' : 'border-line'}`}>
                <input type="radio" name="rd-target" checked={mode === 'all'} onChange={() => setMode('all')} />
                Todos os grupos ativos
              </label>
              <label className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${mode === 'selected' ? 'border-primary bg-primary/5' : 'border-line'}`}>
                <input type="radio" name="rd-target" checked={mode === 'selected'} onChange={() => setMode('selected')} />
                Escolher grupos
              </label>
            </div>
            {mode === 'selected' ? (
              <div role="group" aria-label="Grupos" className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1">
                {activeGroups.length === 0 ? (
                  <p className="text-xs text-muted">Nenhum grupo ativo nesta conta.</p>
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

          <p className="flex items-start gap-2 rounded-lg bg-info px-3 py-2 text-[11px] text-ink">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            {productIds.length} oferta(s) serão agendadas — uma por horário sorteado no dia escolhido.
          </p>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button loading={schedule.isPending} disabled={blocked} onClick={() => schedule.mutate()}>
              <Shuffle className="size-4" aria-hidden />
              Agendar aleatório
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
