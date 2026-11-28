import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  CheckCheck,
  Inbox,
  Info,
  MessageSquareText,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react'
import { toast } from 'sonner'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { engagementApi } from '../../../services/engagementApi.ts'
import type {
  EngagementAccount,
  EngagementEvent,
  EngagementPlatform,
  EngagementRule,
  EngagementRuleInput,
  EngagementSimulation,
} from '../../../types/engagement.ts'
import { ENGAGEMENT_PLATFORM_META } from '../engagementPlatformMeta.ts'
import EngagementPlatformCard from '../components/EngagementPlatformCard.tsx'
import EngagementRuleModal from '../components/EngagementRuleModal.tsx'
import EngagementSimulateModal from '../components/EngagementSimulateModal.tsx'

// ============================================================================
// Engajamento — add-on INDEPENDENTE de Redes Sociais.
//
// Aqui o cliente conecta a conta, cria regras de comentário → resposta/DM,
// acompanha a fila de aprovação e as métricas. Nada nesta página depende do
// módulo de publicação (`social`), de WhatsApp ou de plano.
// ============================================================================

function eventStatusBadge(status: string) {
  switch (status) {
    case 'COMPLETED':
      return <Badge variant="success">Respondido</Badge>
    case 'PUBLIC_REPLIED':
      return <Badge variant="success">Resposta pública</Badge>
    case 'DM_SENT':
      return <Badge variant="success">DM enviada</Badge>
    case 'PARTIAL':
      return <Badge variant="warning">Parcial</Badge>
    case 'QUEUED_APPROVAL':
      return <Badge variant="info">Aguardando aprovação</Badge>
    case 'PROCESSING':
      return <Badge variant="info">Processando</Badge>
    case 'FAILED':
      return <Badge variant="danger">Falhou</Badge>
    case 'REJECTED':
      return <Badge variant="neutral">Rejeitado</Badge>
    case 'OPT_OUT':
      return <Badge variant="warning">Opt-out</Badge>
    case 'SKIPPED':
      return <Badge variant="neutral">Ignorado</Badge>
    default:
      return <Badge variant="neutral">{status}</Badge>
  }
}

function ruleStatusBadge(status: string) {
  if (status === 'ACTIVE') return <Badge variant="success">Ativa</Badge>
  if (status === 'PAUSED') return <Badge variant="warning">Pausada</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

export default function EngagementPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<EngagementRule | null>(null)
  const [simulatingRule, setSimulatingRule] = useState<EngagementRule | null>(null)
  const [simulation, setSimulation] = useState<EngagementSimulation | null>(null)

  const statusQuery = useQuery({
    queryKey: ['engagement-status'],
    queryFn: engagementApi.getStatus,
    retry: false,
  })
  const accountsQuery = useQuery({
    queryKey: ['engagement-accounts'],
    queryFn: () => engagementApi.listAccounts(),
    retry: false,
    enabled: statusQuery.data?.enabled === true,
  })
  const rulesQuery = useQuery({
    queryKey: ['engagement-rules'],
    queryFn: () => engagementApi.listRules(),
    retry: false,
    enabled: statusQuery.data?.enabled === true,
  })
  const queueQuery = useQuery({
    queryKey: ['engagement-queue'],
    queryFn: () => engagementApi.listEvents({ status: 'QUEUED_APPROVAL', limit: 50 }),
    retry: false,
    enabled: statusQuery.data?.enabled === true,
  })
  const summaryQuery = useQuery({
    queryKey: ['engagement-summary'],
    queryFn: () => engagementApi.getSummary(),
    retry: false,
    enabled: statusQuery.data?.enabled === true,
  })

  async function refreshAll(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['engagement-status'] }),
      queryClient.invalidateQueries({ queryKey: ['engagement-accounts'] }),
      queryClient.invalidateQueries({ queryKey: ['engagement-rules'] }),
      queryClient.invalidateQueries({ queryKey: ['engagement-queue'] }),
      queryClient.invalidateQueries({ queryKey: ['engagement-summary'] }),
    ])
  }

  const connectMutation = useMutation({
    mutationFn: async (platform: EngagementPlatform): Promise<EngagementAccount | null> => {
      const start = await engagementApi.startOAuth(platform)

      // Mock: conclui o callback sem sair da página (dev/staging).
      if (statusQuery.data?.provider === 'mock') {
        const state = new URL(start.authUrl).searchParams.get('state')
        if (!state) throw new Error('State OAuth ausente na URL de autorização.')
        return engagementApi.mockCallback(state)
      }

      window.location.assign(start.authUrl)
      return null
    },
    onSuccess: async (account) => {
      if (!account) return
      toast.success('Conta conectada ao engajamento.')
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const disconnectMutation = useMutation({
    mutationFn: (engagementAccountId: string) => engagementApi.disconnect(engagementAccountId),
    onSuccess: async () => {
      toast.success('Conta desconectada do engajamento.')
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const saveRuleMutation = useMutation({
    mutationFn: (input: { data: EngagementRuleInput; engagementRuleId?: string }) =>
      input.engagementRuleId
        ? engagementApi.updateRule(input.engagementRuleId, input.data)
        : engagementApi.createRule(input.data),
    onSuccess: async () => {
      toast.success('Regra salva.')
      setRuleModalOpen(false)
      setEditingRule(null)
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const toggleRuleMutation = useMutation({
    mutationFn: (rule: EngagementRule) =>
      engagementApi.updateRule(rule.engagementRuleId, {
        status: rule.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
      }),
    onSuccess: async () => {
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const archiveRuleMutation = useMutation({
    mutationFn: (engagementRuleId: string) => engagementApi.archiveRule(engagementRuleId),
    onSuccess: async () => {
      toast.success('Regra removida.')
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const simulateMutation = useMutation({
    mutationFn: (input: {
      engagementRuleId: string
      commentText: string
      commenterUsername?: string
      externalPostId?: string
    }) =>
      engagementApi.simulateRule(input.engagementRuleId, {
        commentText: input.commentText,
        ...(input.commenterUsername ? { commenterUsername: input.commenterUsername } : {}),
        ...(input.externalPostId ? { externalPostId: input.externalPostId } : {}),
      }),
    onSuccess: (result) => setSimulation(result),
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const approveMutation = useMutation({
    mutationFn: (engagementEventId: string) => engagementApi.approveEvent(engagementEventId),
    onSuccess: async () => {
      toast.success('Resposta aprovada e enviada.')
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const rejectMutation = useMutation({
    mutationFn: (engagementEventId: string) => engagementApi.rejectEvent(engagementEventId),
    onSuccess: async () => {
      toast.success('Resposta rejeitada.')
      await refreshAll()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  // Retorno do OAuth real: `#engagement_connected=1` ou `#engagement_error=...`.
  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '')
    if (!raw) return
    const params = new URLSearchParams(raw)
    const connected = params.get('engagement_connected')
    const error = params.get('engagement_error')
    if (!connected && !error) return

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    if (error) {
      toast.error(error)
      return
    }
    toast.success('Conta conectada ao engajamento.')
    void refreshAll()
    // `refreshAll` é estável o suficiente: só reage ao hash na montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const accountsByPlatform = useMemo(() => {
    const map = new Map<EngagementPlatform, EngagementAccount[]>()
    for (const account of accountsQuery.data ?? []) {
      const current = map.get(account.platform) ?? []
      current.push(account)
      map.set(account.platform, current)
    }
    return map
  }, [accountsQuery.data])

  const summary = summaryQuery.data
  const sentTotal = summary
    ? (summary.totals['COMPLETED'] ?? 0) +
      (summary.totals['PUBLIC_REPLIED'] ?? 0) +
      (summary.totals['DM_SENT'] ?? 0) +
      (summary.totals['PARTIAL'] ?? 0)
    : 0
  const sent24h = summary
    ? (summary.last24h['COMPLETED'] ?? 0) +
      (summary.last24h['PUBLIC_REPLIED'] ?? 0) +
      (summary.last24h['DM_SENT'] ?? 0) +
      (summary.last24h['PARTIAL'] ?? 0)
    : 0

  if (statusQuery.isLoading) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted">Carregando Engajamento…</p>
      </Card>
    )
  }

  if (statusQuery.isError || !statusQuery.data) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Sparkles className="mx-auto size-8 text-muted" aria-hidden />
        <h1 className="mt-3 text-xl font-bold text-ink">Engajamento</h1>
        <p className="mt-2 text-sm text-muted">
          Não foi possível carregar o módulo agora. Tente novamente em instantes.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => void statusQuery.refetch()}>
          Tentar novamente
        </Button>
      </Card>
    )
  }

  const status = statusQuery.data

  if (!status.enabled) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Sparkles className="mx-auto size-8 text-muted" aria-hidden />
        <div className="mt-3 flex items-center justify-center gap-2">
          <h1 className="text-xl font-bold text-ink">Engajamento</h1>
          <Badge variant="warning">Em rollout</Badge>
        </div>
        <p className="mt-2 text-sm text-muted">
          O add-on de engajamento ainda não está disponível para sua conta. Fale com o suporte
          para entrar na lista de liberação.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/dashboard')}>
          Voltar ao dashboard
        </Button>
      </Card>
    )
  }

  const visiblePlatforms = status.platforms.filter((platform) => platform.enabled)
  const accounts = accountsQuery.data ?? []
  const rules = rulesQuery.data ?? []
  const queue = queueQuery.data ?? []

  if (visiblePlatforms.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Sparkles className="mx-auto size-8 text-muted" aria-hidden />
        <h1 className="mt-3 text-xl font-bold text-ink">Engajamento</h1>
        <p className="mt-2 text-sm text-muted">
          Nenhuma plataforma de engajamento está habilitada para sua conta no momento.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/dashboard')}>
          Voltar ao dashboard
        </Button>
      </Card>
    )
  }

  const connectingPlatform = connectMutation.isPending
    ? (connectMutation.variables ?? null)
    : null
  const disconnectingId = disconnectMutation.isPending
    ? (disconnectMutation.variables ?? null)
    : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink">Engajamento</h1>
            <Badge variant="info">Add-on</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Quem comentar recebe resposta pública e/ou mensagem no direct, automaticamente.
            Produto independente da publicação e do plano de WhatsApp.
          </p>
        </div>
        <Badge variant="neutral" title="Provider configurado na API">
          Provider: {status.provider}
        </Badge>
      </div>

      <Card className="flex items-start gap-3 p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-xs text-muted">
          Cada plataforma tem conta, regras e cota próprias. Desligar ou remover uma não altera as
          outras. Este add-on não publica ofertas e não dispara DM em massa: a mensagem é sempre
          uma resposta reativa ao comentário.
        </p>
      </Card>

      {/* Resumo */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="engagement-summary">
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Respostas enviadas</p>
          <p className="mt-1 text-2xl font-bold text-ink">{sentTotal}</p>
          <p className="text-xs text-muted">{sent24h} nas últimas 24h</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Fila de aprovação</p>
          <p className="mt-1 text-2xl font-bold text-ink" data-testid="engagement-summary-queue">
            {summary?.queuePending ?? queue.length}
          </p>
          <p className="text-xs text-muted">Aguardando revisão humana</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Regras ativas</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary?.rulesActive ?? 0}</p>
          <p className="text-xs text-muted">{rules.length} regra(s) no total</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Contas conectadas</p>
          <p className="mt-1 text-2xl font-bold text-ink">{accounts.length}</p>
          <p className="text-xs text-muted">Em {visiblePlatforms.length} plataforma(s)</p>
        </Card>
      </div>

      {/* Contas por plataforma */}
      <div className="grid gap-4 md:grid-cols-2">
        {visiblePlatforms.map((platform) => (
          <EngagementPlatformCard
            key={platform.platform}
            status={platform}
            accounts={accountsByPlatform.get(platform.platform) ?? []}
            connecting={connectingPlatform === platform.platform}
            disconnectingId={disconnectingId}
            entitlementEnforcement={status.entitlementEnforcement}
            onConnect={(selected) => connectMutation.mutate(selected)}
            onDisconnect={(id) => disconnectMutation.mutate(id)}
          />
        ))}
      </div>

      {/* Regras */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <MessageSquareText className="size-5 text-primary" aria-hidden />
              Regras de resposta
            </h2>
            <p className="mt-1 text-sm text-muted">
              Escolha o gatilho, o texto da resposta pública e/ou da mensagem direta.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditingRule(null)
              setRuleModalOpen(true)
            }}
            disabled={accounts.length === 0}
          >
            <Plus className="mr-1 size-4" aria-hidden />
            Nova regra
          </Button>
        </div>

        {accounts.length === 0 && (
          <p className="mt-3 text-xs text-warning">
            Conecte uma conta acima para poder criar regras.
          </p>
        )}

        {rulesQuery.isError && (
          <p className="mt-3 text-xs text-warning">
            Não foi possível carregar as regras agora.
          </p>
        )}

        {rules.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={Wand2}
            title="Nenhuma regra criada"
            description="Crie a primeira regra para responder automaticamente a quem comentar."
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {rules.map((rule) => (
              <li
                key={rule.engagementRuleId}
                className="rounded-xl border border-line p-4"
                data-testid={`engagement-rule-row-${rule.engagementRuleId}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-ink">{rule.name}</p>
                      {ruleStatusBadge(rule.status)}
                      <Badge variant="neutral">
                        {ENGAGEMENT_PLATFORM_META[rule.platform].label}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {rule.triggerMode === 'ANY_COMMENT'
                        ? 'Qualquer comentário'
                        : `Palavras: ${rule.keywords.join(', ')}`}
                      {' · '}
                      {rule.replyMode === 'AUTO' ? 'Automático' : 'Aprovação humana'}
                      {rule.externalPostId ? ` · Post ${rule.externalPostId}` : ' · Qualquer post'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <Button
                      variant="ghost"
                      className="text-xs"
                      onClick={() => {
                        setSimulation(null)
                        setSimulatingRule(rule)
                      }}
                    >
                      Simular
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-xs"
                      onClick={() => {
                        setEditingRule(rule)
                        setRuleModalOpen(true)
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-xs"
                      loading={
                        toggleRuleMutation.isPending &&
                        toggleRuleMutation.variables?.engagementRuleId === rule.engagementRuleId
                      }
                      onClick={() => toggleRuleMutation.mutate(rule)}
                    >
                      {rule.status === 'ACTIVE' ? (
                        <Pause className="mr-1 size-3.5" aria-hidden />
                      ) : (
                        <Play className="mr-1 size-3.5" aria-hidden />
                      )}
                      {rule.status === 'ACTIVE' ? 'Pausar' : 'Ativar'}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-xs text-danger"
                      loading={
                        archiveRuleMutation.isPending &&
                        archiveRuleMutation.variables === rule.engagementRuleId
                      }
                      onClick={() => archiveRuleMutation.mutate(rule.engagementRuleId)}
                    >
                      <Trash2 className="mr-1 size-3.5" aria-hidden />
                      Remover
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Fila de aprovação */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <Inbox className="size-5 text-primary" aria-hidden />
              Fila de aprovação
            </h2>
            <p className="mt-1 text-sm text-muted">
              Comentários que aguardam sua revisão antes de qualquer resposta sair.
            </p>
          </div>
          <Badge variant={queue.length > 0 ? 'info' : 'neutral'}>{queue.length} na fila</Badge>
        </div>

        {queueQuery.isError && (
          <p className="mt-3 text-xs text-warning">
            Não foi possível carregar a fila agora.
          </p>
        )}

        {queue.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={CheckCheck}
            title="Nada aguardando aprovação"
            description="Quando uma regra estiver no modo “Aprovação humana”, os comentários aparecem aqui."
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {queue.map((event: EngagementEvent) => (
              <li
                key={event.engagementEventId}
                className="rounded-xl border border-line p-4"
                data-testid={`engagement-queue-item-${event.engagementEventId}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">
                        @{event.commenterUsername || 'comentarista'}
                      </p>
                      <Badge variant="neutral">
                        {ENGAGEMENT_PLATFORM_META[event.platform].label}
                      </Badge>
                      {eventStatusBadge(event.status)}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted">
                      “{event.commentText}”
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="success"
                      className="text-xs"
                      loading={
                        approveMutation.isPending &&
                        approveMutation.variables === event.engagementEventId
                      }
                      onClick={() => approveMutation.mutate(event.engagementEventId)}
                    >
                      Aprovar
                    </Button>
                    <Button
                      variant="outline"
                      className="text-xs"
                      loading={
                        rejectMutation.isPending &&
                        rejectMutation.variables === event.engagementEventId
                      }
                      onClick={() => rejectMutation.mutate(event.engagementEventId)}
                    >
                      Rejeitar
                    </Button>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {event.publicReplyText && (
                    <div className="rounded-lg bg-hover/60 p-2.5">
                      <p className="text-[11px] uppercase tracking-wide text-muted">
                        Resposta pública
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">
                        {event.publicReplyText}
                      </p>
                    </div>
                  )}
                  {event.privateReplyText && (
                    <div className="rounded-lg bg-hover/60 p-2.5">
                      <p className="text-[11px] uppercase tracking-wide text-muted">Mensagem direta</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">
                        {event.privateReplyText}
                      </p>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="flex items-center gap-2 text-xs text-muted">
          <Send className="size-4 text-primary" aria-hidden />
          O envio automático respeita cooldown por pessoa, limite diário da regra e opt-out.
        </p>
        <Badge variant={status.entitlementEnforcement ? 'info' : 'neutral'}>
          {status.entitlementEnforcement ? 'Add-on cobrado à parte' : 'Enforcement desligado'}
        </Badge>
      </Card>

      {ruleModalOpen && (
        <EngagementRuleModal
          key={editingRule?.engagementRuleId ?? 'new-rule'}
          open
          rule={editingRule}
          accounts={accounts}
          submitting={saveRuleMutation.isPending}
          onClose={() => {
            setRuleModalOpen(false)
            setEditingRule(null)
          }}
          onSubmit={(input, engagementRuleId) =>
            saveRuleMutation.mutate({
              data: input,
              ...(engagementRuleId ? { engagementRuleId } : {}),
            })
          }
        />
      )}

      {simulatingRule && (
        <EngagementSimulateModal
          key={simulatingRule.engagementRuleId}
          open
          rule={simulatingRule}
          running={simulateMutation.isPending}
          result={simulation}
          onClose={() => {
            setSimulatingRule(null)
            setSimulation(null)
          }}
          onRun={(input) => {
            simulateMutation.mutate({
              engagementRuleId: simulatingRule.engagementRuleId,
              ...input,
            })
          }}
        />
      )}
    </div>
  )
}
