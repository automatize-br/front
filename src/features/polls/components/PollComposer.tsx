import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Info,
  Plus,
  Search,
  Send,
  X,
  Zap,
} from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import DateTimeField from '../../../components/ui/DateTimeField.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import PlanLimitInline from '../../plans/components/PlanLimitInline.tsx'
import PollPreview from '../components/PollPreview.tsx'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { messageApi } from '../../../services/messageApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { ISendMessageInput } from '../../../types/message.ts'

interface PollOption {
  id: number
  text: string
}

function initialOptions(): PollOption[] {
  return [
    { id: 1, text: '' },
    { id: 2, text: '' },
  ]
}

function minLocalDateTime(): string {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
  return date.toISOString().slice(0, 16)
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function hasDuplicateOptions(options: PollOption[]): boolean {
  const values = options
    .map((option) => option.text.trim().toLocaleLowerCase('pt-BR'))
    .filter(Boolean)
  return new Set(values).size !== values.length
}

interface PollComposerProps {
  onSent?: (messageId: string) => void
}

export default function PollComposer({ onSent }: PollComposerProps) {
  const queryClient = useQueryClient()
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<PollOption[]>(initialOptions)
  const [multiple, setMultiple] = useState(false)
  const [accountId, setAccountId] = useState('')
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const nextOptionId = useRef(3)
  const focusOptionId = useRef<number | null>(null)

  useEffect(() => {
    const id = focusOptionId.current
    if (id === null) return
    focusOptionId.current = null
    document.getElementById(`poll-option-${id}`)?.focus()
  }, [options])

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const connectedAccounts = useMemo(
    () => (accounts ?? []).filter((account) => account.status === 'CONNECTED'),
    [accounts],
  )

  const { data: groupsData } = useQuery({
    queryKey: ['groups', 'polls', accountId],
    queryFn: () => groupApi.list({ whatsappAccountId: accountId, limit: 100 }),
    enabled: Boolean(accountId),
  })
  const groups = groupsData?.items ?? []

  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const groupsPerSend = planLimits?.limits.groupsPerSend ?? 0

  const searchTerm = normalize(search.trim())
  const filteredGroups = searchTerm
    ? groups.filter((group) => normalize(group.name).includes(searchTerm))
    : groups

  const validationError = !question.trim()
    ? 'Escreva a pergunta'
    : options.some((option) => !option.text.trim())
      ? 'Preencha ou remova as opções vazias'
      : options.length < 2
        ? 'Adicione pelo menos 2 opções'
        : hasDuplicateOptions(options)
          ? 'Há opções repetidas'
          : !accountId
            ? 'Selecione a conexão de WhatsApp'
            : selectedGroups.length === 0
              ? 'Selecione pelo menos um grupo'
              : null

  function updateOption(id: number, text: string) {
    setOptions((current) => current.map((option) => (option.id === id ? { ...option, text } : option)))
  }

  function moveOption(index: number, direction: -1 | 1) {
    setOptions((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  function addOption() {
    if (options.length >= 12) return
    const id = nextOptionId.current++
    focusOptionId.current = id
    setOptions((current) => [...current, { id, text: '' }])
  }

  function removeOption(id: number) {
    if (options.length <= 2) return
    setOptions((current) => current.filter((option) => option.id !== id))
  }

  function toggleGroup(groupId: string, checked: boolean) {
    if (checked && groupsPerSend > 0 && selectedGroups.length >= groupsPerSend) {
      toast.warning(`Seu plano permite até ${groupsPerSend} grupo(s) por envio.`)
      return
    }
    setSelectedGroups((current) =>
      checked ? [...current, groupId] : current.filter((id) => id !== groupId),
    )
  }

  function buildInput(): ISendMessageInput {
    return {
      whatsappAccountId: accountId,
      groupIds: selectedGroups,
      poll: {
        question: question.trim(),
        choices: options.map((option) => option.text.trim()),
        multiple,
      },
    }
  }

  const send = useMutation({
    mutationFn: () => messageApi.send(buildInput()),
    onSuccess: (message) => {
      setConfirmOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['messages'] })
      void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
      void queryClient.invalidateQueries({ queryKey: ['polls'] })
      toast.success(`Enquete enviada para ${message.summary.sent} grupo(s)!`)
      onSent?.(message.messageId)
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
      void queryClient.invalidateQueries({ queryKey: ['polls'] })
      toast.success('Enquete agendada! Veja em Próximos envios.')
      resetForm()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function resetForm() {
    setQuestion('')
    setOptions(initialOptions())
    nextOptionId.current = 3
    setMultiple(false)
    setSelectedGroups([])
    setSearch('')
    setScheduleAt('')
  }

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-5">
          <h2 className="text-sm font-bold text-ink">Criar enquete</h2>

          <div className="mt-4">
            <InputField
              label="Pergunta"
              placeholder="Ex.: Que tipo de oferta vocês querem amanhã?"
              maxLength={255}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              hint={`${question.length}/255`}
            />
          </div>

          <div className="mt-5 border-t border-line pt-5">
            <p className="text-sm font-medium text-ink">Opções de resposta</p>
            <div className="mt-2 space-y-2">
              {options.map((option, index) => (
                <div key={option.id} className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <InputField
                      id={`poll-option-${option.id}`}
                      aria-label={`Opção ${index + 1}`}
                      placeholder={`Opção ${index + 1}`}
                      maxLength={100}
                      value={option.text}
                      onChange={(event) => updateOption(option.id, event.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Mover opção ${index + 1} para cima`}
                    disabled={index === 0}
                    onClick={() => moveOption(index, -1)}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink disabled:opacity-40"
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover opção ${index + 1} para baixo`}
                    disabled={index === options.length - 1}
                    onClick={() => moveOption(index, 1)}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink disabled:opacity-40"
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remover opção ${index + 1}`}
                    disabled={options.length <= 2}
                    onClick={() => removeOption(option.id)}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink disabled:opacity-40"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
            </div>

            {hasDuplicateOptions(options) ? (
              <p className="mt-2 text-xs font-medium text-warning">Há opções repetidas.</p>
            ) : null}

            <button
              type="button"
              onClick={addOption}
              disabled={options.length >= 12}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line text-sm font-semibold text-primary hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden />
              Adicionar opção
            </button>
            <p className="mt-1 text-xs text-muted">De 2 a 12 opções, com até 100 caracteres cada.</p>
          </div>

          <div className="mt-5 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">Permitir várias respostas</p>
              <p className="text-xs text-muted">
                Quando ativado, cada pessoa poderá marcar mais de uma opção.
              </p>
            </div>
            <Toggle checked={multiple} onChange={setMultiple} label="Permitir várias respostas" />
          </div>

          <div className="mt-5 border-t border-line pt-5">
            <h3 className="mb-2 text-sm font-medium text-ink">Conexão de WhatsApp</h3>
            {connectedAccounts.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma instância conectada. Conecte em{' '}
                <Link to="/whatsapp" className="font-semibold text-primary hover:underline">
                  WhatsApp
                </Link>
                .
              </p>
            ) : (
              <Select
                className="w-full"
                value={accountId}
                onChange={(value) => {
                  setAccountId(value)
                  setSelectedGroups([])
                  setSearch('')
                }}
                aria-label="Conexão de WhatsApp"
                placeholder="Selecione a conexão"
                options={connectedAccounts.map((account) => ({
                  value: account.whatsappAccountId,
                  label: `${account.displayName || account.instanceName} (${account.groupsCount} grupos)`,
                }))}
              />
            )}
          </div>

          <div className="mt-5 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="text-sm font-medium text-ink">Grupos de destino</h3>
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                <span className="text-xs text-muted">
                  {selectedGroups.length}{' '}
                  {selectedGroups.length === 1 ? 'grupo selecionado' : 'grupos selecionados'}
                </span>
                {selectedGroups.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedGroups([])}
                    className="-my-3 inline-flex min-h-11 items-center px-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Limpar seleção
                  </button>
                ) : null}
              </div>
            </div>

            {!accountId ? (
              <p className="mt-2 text-sm text-muted">Selecione uma conexão para ver os grupos.</p>
            ) : (
              <>
                <div className="mt-3">
                  <InputField
                    icon={<Search className="size-4" />}
                    aria-label="Buscar grupo"
                    placeholder="Buscar grupo..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                {groups.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">Nenhum grupo sincronizado nesta conta.</p>
                ) : filteredGroups.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">
                    Nenhum grupo encontrado para "{search.trim()}".
                  </p>
                ) : (
                  <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto pr-1">
                    {filteredGroups.map((group) => (
                      <li key={group.groupId}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-hover">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={selectedGroups.includes(group.groupId)}
                            onChange={(event) => toggleGroup(group.groupId, event.target.checked)}
                          />
                          <span className="min-w-0 flex-1 truncate">{group.name}</span>
                          <span className="text-xs text-muted">{group.participantCount} membros</span>
                          {group.sendOffers ? (
                            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                              ativo
                            </span>
                          ) : null}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </Card>

        <div className="space-y-6 lg:sticky lg:top-6">
          <Card className="p-5">
            <h2 className="text-sm font-bold text-ink">Prévia da enquete</h2>
            <p className="mt-0.5 text-xs text-muted">Confira antes de enviar.</p>
            <div className="mt-3">
              <PollPreview question={question} choices={options.map((option) => option.text)} multiple={multiple} />
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Cada grupo recebe a sua própria enquete, e os votos ficam em cada grupo.
            </p>
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-bold text-ink">Envio</h2>

            <Button fullWidth disabled={Boolean(validationError)} onClick={() => setConfirmOpen(true)}>
              <Send className="size-4" aria-hidden />
              Enviar agora
            </Button>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" aria-hidden /> ou agende{' '}
              <span className="h-px flex-1 bg-line" aria-hidden />
            </div>

            <DateTimeField
              label="Data e hora do envio"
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
              Agendar enquete
            </Button>

            {validationError ? <p className="text-xs font-medium text-warning">{validationError}</p> : null}
          </Card>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title="Confirmar envio da enquete"
        description="A enquete começará a ser enviada imediatamente."
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-3 text-sm text-ink">
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs font-medium text-ink">
            ⚠️ Atenção: o envio começará imediatamente para{' '}
            <strong>{selectedGroups.length} grupo(s)</strong> da conta selecionada.
            {groupsPerSend > 0 ? (
              <PlanLimitInline
                className="mt-1"
                label="Limite do plano"
                used={selectedGroups.length}
                limit={groupsPerSend}
                unit="grupos por envio"
              />
            ) : null}
          </div>
          <div className="max-h-64 overflow-y-auto">
            <PollPreview
              question={question}
              choices={options.map((option) => option.text)}
              multiple={multiple}
            />
          </div>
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
    </>
  )
}
