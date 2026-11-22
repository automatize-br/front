import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ListChecks, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { pollApi } from '../../../services/pollApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IPollResults } from '../../../types/poll.ts'

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

const STATUS_BADGES: Record<string, { label: string; variant: BadgeVariant }> = {
  SENT: { label: 'Enviada', variant: 'success' },
  SCHEDULED: { label: 'Agendada', variant: 'info' },
  PROCESSING: { label: 'Enviando', variant: 'info' },
  FAILED: { label: 'Falhou', variant: 'danger' },
  CANCELLED: { label: 'Cancelada', variant: 'neutral' },
}

function statusBadge(status: string): { label: string; variant: BadgeVariant } {
  return STATUS_BADGES[status] ?? { label: status, variant: 'neutral' }
}

function formatPollDate(iso: string): string {
  const date = new Date(iso)
  const day = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(date)
  const time = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
  return `${day} às ${time}`
}

function votesLabel(count: number): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? 'voto' : 'votos'}`
}

function votersLabel(count: number): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? 'votante' : 'votantes'}`
}

function groupsLabel(count: number): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? 'grupo' : 'grupos'}`
}

function peopleVotedLabel(count: number): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? 'pessoa votou' : 'pessoas votaram'}`
}

function percentLabel(votes: number, totalVoters: number): number {
  return totalVoters > 0 ? Math.round((votes / totalVoters) * 100) : 0
}

function PollResultsDetail({ data }: { data: IPollResults }) {
  const [groupFilter, setGroupFilter] = useState('all')
  const selectedGroup =
    groupFilter === 'all' ? null : (data.groups.find((group) => group.groupId === groupFilter) ?? null)
  const totals = selectedGroup ? selectedGroup.totals : data.totals
  const totalVoters = selectedGroup ? selectedGroup.totalVoters : data.totalVoters
  const maxVotes = totals.reduce((max, total) => Math.max(max, total.votes), 0)
  const notSent = (data.status === 'SCHEDULED' || data.status === 'PROCESSING') && data.sentGroups === 0
  const sentGroupsLabel = `${data.sentGroups} de ${data.groupsCount} ${
    data.groupsCount === 1 ? 'grupo enviado' : 'grupos enviados'
  }`

  return (
    <>
      <p className="text-base font-bold break-words text-ink">{data.question}</p>
      <p className="mt-1 text-xs text-muted">
        {data.accountName} · {formatPollDate(data.scheduledAt ?? data.createdAt)} · {sentGroupsLabel}
        {data.selectableCount > 1 ? ' · várias respostas' : ''}
      </p>

      {notSent ? null : (
        <div className="mt-4">
          <Select
            aria-label="Filtrar por grupo"
            className="w-full sm:w-72"
            value={groupFilter}
            onChange={setGroupFilter}
            options={[
              { value: 'all', label: 'Todos os grupos (somados)' },
              ...data.groups.map((group) => ({
                value: group.groupId,
                label: `${group.groupName} (${votersLabel(group.totalVoters)})`,
              })),
            ]}
          />
        </div>
      )}

      {notSent ? (
        <p className="mt-4 rounded-lg bg-info px-3.5 py-2.5 text-xs text-primary">
          Esta enquete ainda não foi enviada. Os votos aparecem aqui depois do envio.
        </p>
      ) : (
        <>
          {totalVoters === 0 ? <p className="mt-4 text-xs text-muted">Ainda não há votos.</p> : null}
          <ul className="mt-3 space-y-3">
            {totals.map((total, index) => {
              const percentage = percentLabel(total.votes, totalVoters)
              const isTop = total.votes > 0 && total.votes === maxVotes
              return (
                <li key={`${total.choice}-${index}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="min-w-0 break-words text-sm text-ink">{total.choice}</span>
                      {isTop ? <Badge variant="success">Mais votada</Badge> : null}
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-ink tabular-nums">
                      {votesLabel(total.votes)} · {percentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-hover">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {notSent ? null : (
        <div className="mt-5 space-y-1 border-t border-line pt-4 text-xs text-muted">
          <p>{peopleVotedLabel(totalVoters)}</p>
          <p>Os votos chegam do WhatsApp e a tela atualiza sozinha a cada 30 segundos.</p>
          {data.selectableCount > 1 ? (
            <p>Como cada pessoa pode marcar várias opções, a soma das porcentagens pode passar de 100%.</p>
          ) : null}
          {groupFilter === 'all' ? <p>Quem está em mais de um grupo conta uma vez em cada grupo.</p> : null}
        </div>
      )}
    </>
  )
}

interface PollResultsProps {
  selectedId: string
  onSelect: (messageId: string) => void
  onCreate: () => void
}

export default function PollResults({ selectedId, onSelect, onCreate }: PollResultsProps) {
  const detailRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()

  // Pedido do dono (22/11/2026): poder EXCLUIR a enquete (não só criar/ver).
  const remove = useMutation({
    mutationFn: (messageId: string) => pollApi.remove(messageId),
    onSuccess: (result, messageId) => {
      void queryClient.invalidateQueries({ queryKey: ['polls'] })
      if (messageId === selectedId) onSelect('')
      toast.success(result.cancelled ? 'Enquete agendada cancelada e excluída.' : 'Enquete excluída.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function confirmDelete(messageId: string, question: string): void {
    const label = question.trim().length > 60 ? `${question.trim().slice(0, 60)}…` : question.trim()
    if (!window.confirm(`Excluir a enquete "${label}"? Os votos registrados serão apagados.`)) return
    remove.mutate(messageId)
  }

  const {
    data: polls,
    isLoading: pollsLoading,
    isError: pollsError,
    refetch: refetchPolls,
  } = useQuery({
    queryKey: ['polls'],
    queryFn: () => pollApi.list(20),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })

  const effectiveId = selectedId || polls?.[0]?.messageId || ''

  useEffect(() => {
    if (selectedId) return
    const first = polls?.[0]
    if (first) onSelect(first.messageId)
  }, [selectedId, polls, onSelect])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['polls', effectiveId],
    queryFn: () => pollApi.results(effectiveId),
    enabled: Boolean(effectiveId),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })

  function selectPoll(messageId: string) {
    onSelect(messageId)
    if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => {
        detailRef.current?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'start',
        })
      }, 0)
    }
  }

  if (pollsLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
    )
  }

  if (pollsError) {
    return (
      <Card className="p-5">
        <p className="text-sm text-danger">Não foi possível carregar as enquetes.</p>
        <Button variant="outline" className="mt-3 min-h-11" onClick={() => void refetchPolls()}>
          Tentar de novo
        </Button>
      </Card>
    )
  }

  if (!polls || polls.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Nenhuma enquete enviada ainda"
        description="Crie a primeira enquete e acompanhe os votos por aqui."
        action={
          <Button className="min-h-11" onClick={onCreate}>
            Criar enquete
          </Button>
        }
      />
    )
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">Enquetes enviadas</h2>
        <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
          {polls.map((poll) => {
            const badge = statusBadge(poll.status)
            const isSelected = poll.messageId === effectiveId
            return (
              <li key={poll.messageId} className="flex items-stretch gap-1">
                <button
                  type="button"
                  onClick={() => selectPoll(poll.messageId)}
                  className={`min-h-11 min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    isSelected ? 'border-primary bg-primary/5' : 'border-line hover:bg-hover'
                  }`}
                >
                  <p className="line-clamp-2 text-sm font-medium text-ink">{poll.question}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <span>{formatPollDate(poll.scheduledAt ?? poll.createdAt)}</span>
                    <span aria-hidden>·</span>
                    <span>{votersLabel(poll.totalVoters)}</span>
                    <span aria-hidden>·</span>
                    <span>{groupsLabel(poll.groupsCount)}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Excluir enquete ${poll.question}`}
                  title="Excluir enquete"
                  disabled={remove.isPending}
                  onClick={() => confirmDelete(poll.messageId, poll.question)}
                  className="flex w-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      <div ref={detailRef} className="lg:sticky lg:top-6">
        <Card className="p-5">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="space-y-3 pt-2">
                {[0, 1, 2].map((index) => (
                  <Skeleton key={index} className="h-10 w-full" />
                ))}
              </div>
            </div>
          ) : isError || !data ? (
            <div className="space-y-3">
              <p className="text-sm text-danger">Não foi possível carregar os resultados.</p>
              <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
                Tentar de novo
              </Button>
            </div>
          ) : (
            <PollResultsDetail key={effectiveId} data={data} />
          )}
        </Card>
      </div>
    </div>
  )
}
