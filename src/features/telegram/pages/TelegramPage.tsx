import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ExternalLink,
  Info,
  Link2,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'

import AlertDialog from '../../../components/ui/AlertDialog.tsx'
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
import { telegramApi } from '../../../services/telegramApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatDate } from '../../../utils/format.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type {
  ITelegramAccountView,
  ITelegramGroupView,
  ITelegramPreview,
  ITelegramSendResult,
  TelegramAccountStatus,
  TelegramChatType,
  TelegramGroupStatus,
  TelegramParseMode,
  TelegramSendRequest,
} from '../../../types/telegram.ts'

// ============================================================================
// Telegram (ADMIN-ONLY — Fase 1 Bot API oficial).
// Tela do painel administrativo: bots conectados (token via @BotFather),
// grupos/canais, webhook, limites e envio manual. Usuário comum não acessa
// a rota nem recebe dados do módulo.
// ============================================================================

const ACCOUNT_STATUS: Record<
  TelegramAccountStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  CONNECTED: { label: 'Conectado', variant: 'success' },
  CONNECTING: { label: 'Conectando', variant: 'warning' },
  DISCONNECTED: { label: 'Desconectado', variant: 'neutral' },
  ERROR: { label: 'Erro / token inválido', variant: 'danger' },
}

const GROUP_STATUS: Record<TelegramGroupStatus, { label: string; variant: 'success' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Ativo', variant: 'success' },
  INACTIVE: { label: 'Inativo (ausente no sync)', variant: 'warning' },
  REMOVED: { label: 'Removido', variant: 'neutral' },
}

const CHAT_TYPE_LABELS: Record<TelegramChatType, string> = {
  private: 'Privado',
  group: 'Grupo',
  supergroup: 'Supergrupo',
  channel: 'Canal',
}

const BLOCK_REASONS: Record<string, string> = {
  quota: 'Cota diária por chat atingida',
  throttle: 'Limite de envios por hora do bot atingido',
  userTotal: 'Teto global diário do usuário atingido (compartilhado com WhatsApp)',
  gap: 'Intervalo mínimo entre envios neste chat ainda não cumprido',
  provider: 'Provedor temporariamente indisponível',
  group: 'Chat indisponível no Telegram (bot removido/sem permissão)',
}

function reasonLabel(reason: string | undefined): string {
  if (!reason) return 'Bloqueado'
  return BLOCK_REASONS[reason] ?? reason
}

function marketplaceLabel(value: string): string {
  return (MARKETPLACE_LABELS as Record<string, string>)[value] ?? value
}

function parseModeOptions() {
  return [
    { value: '', label: 'Texto simples (sem formatação)' },
    { value: 'HTML', label: 'HTML' },
    { value: 'MarkdownV2', label: 'MarkdownV2' },
  ]
}

function AccountCard({
  account,
  active,
  onSelect,
  onRemove,
  onRegisterWebhook,
  registeringWebhook,
}: {
  account: ITelegramAccountView
  active: boolean
  onSelect: () => void
  onRemove: () => void
  onRegisterWebhook: () => void
  registeringWebhook: boolean
}) {
  const status = ACCOUNT_STATUS[account.status]
  return (
    <Card
      className={`cursor-pointer p-4 transition-colors ${active ? 'ring-2 ring-primary' : 'hover:bg-hover/40'}`}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-info text-primary">
            <Bot className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-bold text-ink">
                {account.displayName || account.botUsername}
              </h3>
              <Badge variant={status.variant}>{status.label}</Badge>
              {active && <Badge variant="info">Selecionado</Badge>}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted">
              @{account.botUsername} · ID {account.botId} · provedor {account.provider}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>{account.groupsCount} chat(s) conhecido(s)</span>
              <span>
                Webhook:{' '}
                {account.webhookRegistered ? (
                  <span className="font-semibold text-success">registrado</span>
                ) : (
                  <span className="font-semibold text-warning">não registrado</span>
                )}
              </span>
              <span>Último webhook: {account.lastWebhookAt ? formatDate(account.lastWebhookAt) : '—'}</span>
              <span>Último sync: {account.lastSyncedAt ? formatDate(account.lastSyncedAt) : '—'}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5" onClick={(event) => event.stopPropagation()}>
          <Button
            variant="outline"
            onClick={onRegisterWebhook}
            loading={registeringWebhook}
            title="Registrar a URL pública HTTPS do webhook no Telegram"
          >
            <Link2 className="size-4" aria-hidden />
            <span className="hidden sm:inline">Webhook</span>
          </Button>
          <Button variant="ghost" onClick={onRemove} aria-label={`Remover bot ${account.botUsername}`}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default function TelegramPage() {
  const queryClient = useQueryClient()

  const contextQuery = useQuery({
    queryKey: ['telegram', 'context'],
    queryFn: telegramApi.context,
    retry: false,
  })
  const context = contextQuery.data

  const accountsQuery = useQuery({
    queryKey: ['telegram', 'accounts'],
    queryFn: telegramApi.listAccounts,
    enabled: context?.enabled === true,
  })
  const accounts = accountsQuery.data ?? []

  const [selectedAccountId, setSelectedAccountId] = useState('')
  const activeAccountId = selectedAccountId || accounts[0]?.telegramAccountId || ''
  const activeAccount = accounts.find((account) => account.telegramAccountId === activeAccountId) ?? null

  const groupsQuery = useQuery({
    queryKey: ['telegram', 'groups', activeAccountId],
    queryFn: () => telegramApi.listGroups(activeAccountId),
    enabled: Boolean(activeAccountId),
  })
  const groups = groupsQuery.data ?? []

  const usageQuery = useQuery({
    queryKey: ['telegram', 'usage', activeAccountId],
    queryFn: () => telegramApi.usage(activeAccountId),
    enabled: Boolean(activeAccountId),
  })

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['telegram'] })
  }

  // --- Criar bot ------------------------------------------------------------

  const [createOpen, setCreateOpen] = useState(false)
  const [token, setToken] = useState('')
  const [displayName, setDisplayName] = useState('')

  const createAccount = useMutation({
    mutationFn: () => telegramApi.createAccount({ token, displayName }),
    onSuccess: (account) => {
      setCreateOpen(false)
      setToken('')
      setDisplayName('')
      setSelectedAccountId(account.telegramAccountId)
      invalidateAll()
      toast.success(`Bot @${account.botUsername} conectado.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // --- Remover bot ----------------------------------------------------------

  const [removeTarget, setRemoveTarget] = useState<ITelegramAccountView | null>(null)

  const deleteAccount = useMutation({
    mutationFn: (telegramAccountId: string) => telegramApi.deleteAccount(telegramAccountId),
    onSuccess: (_result, telegramAccountId) => {
      setRemoveTarget(null)
      if (selectedAccountId === telegramAccountId) setSelectedAccountId('')
      invalidateAll()
      toast.success('Bot removido.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // --- Webhook --------------------------------------------------------------

  const [webhookAccountId, setWebhookAccountId] = useState<string | null>(null)

  const registerWebhook = useMutation({
    mutationFn: (telegramAccountId: string) => telegramApi.registerWebhook(telegramAccountId),
    onMutate: (telegramAccountId) => setWebhookAccountId(telegramAccountId),
    onSuccess: (result) => {
      invalidateAll()
      toast.success(`Webhook registrado: ${result.url}`)
    },
    onError: (error) => toast.error(toApiError(error).message),
    onSettled: () => setWebhookAccountId(null),
  })

  // --- Grupos ---------------------------------------------------------------

  const [registerGroupOpen, setRegisterGroupOpen] = useState(false)
  const [groupChatId, setGroupChatId] = useState('')

  const registerGroup = useMutation({
    mutationFn: () => telegramApi.registerGroup({ telegramAccountId: activeAccountId, chatId: groupChatId.trim() }),
    onSuccess: (group) => {
      setRegisterGroupOpen(false)
      setGroupChatId('')
      invalidateAll()
      toast.success(`Chat "${group.title}" vinculado.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const syncGroups = useMutation({
    mutationFn: () => telegramApi.syncGroups(activeAccountId),
    onSuccess: (result) => {
      invalidateAll()
      toast.success(`Sincronização: ${result.updated} atualizado(s), ${result.missing} ausente(s) de ${result.total}.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const updateGroup = useMutation({
    mutationFn: ({ telegramGroupId, patch }: { telegramGroupId: string; patch: { sendOffers?: boolean } }) =>
      telegramApi.updateGroup(telegramGroupId, patch),
    onSuccess: () => invalidateAll(),
    onError: (error) => {
      toast.error(toApiError(error).message)
      invalidateAll()
    },
  })

  // --- Envio manual ---------------------------------------------------------

  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])
  const [text, setText] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [parseMode, setParseMode] = useState('')
  const [marketplace, setMarketplace] = useState('')
  const [disableNotification, setDisableNotification] = useState(false)
  const [preview, setPreview] = useState<ITelegramPreview | null>(null)
  const [sendResult, setSendResult] = useState<ITelegramSendResult | null>(null)

  const validSelectedGroupIds = selectedGroupIds.filter((id) => groups.some((group) => group.telegramGroupId === id))

  function toggleGroup(telegramGroupId: string, checked: boolean) {
    setSelectedGroupIds((current) =>
      checked ? [...new Set([...current, telegramGroupId])] : current.filter((id) => id !== telegramGroupId),
    )
  }

  function buildSendRequest(): TelegramSendRequest {
    return {
      telegramAccountId: activeAccountId,
      groupIds: validSelectedGroupIds,
      text: text.trim(),
      ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
      ...(parseMode ? { parseMode: parseMode as TelegramParseMode } : {}),
      ...(marketplace ? { marketplace } : {}),
      ...(disableNotification ? { disableNotification: true } : {}),
    }
  }

  const previewSend = useMutation({
    mutationFn: () => telegramApi.preview({ telegramAccountId: activeAccountId, groupIds: validSelectedGroupIds }),
    onSuccess: (data) => {
      setPreview(data)
      setSendResult(null)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const sendMessage = useMutation({
    mutationFn: () => telegramApi.send(buildSendRequest()),
    onSuccess: (result) => {
      setSendResult(result)
      setPreview(null)
      invalidateAll()
      if (result.sent > 0) {
        toast.success(`Enviado para ${result.sent} chat(s).`)
      } else {
        toast.warning('Nenhuma mensagem foi enviada — veja o motivo por chat abaixo.')
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const marketplaceOptions = [
    { value: '', label: 'Nenhuma (mensagem geral)' },
    ...(context?.platforms ?? []).map((value) => ({ value, label: marketplaceLabel(value) })),
  ]

  // --- Render ---------------------------------------------------------------

  if (contextQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (contextQuery.isError || !context) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={AlertTriangle}
          title="Módulo Telegram indisponível"
          description={contextQuery.isError ? toApiError(contextQuery.error).message : 'Não foi possível carregar o contexto.'}
        />
      </Card>
    )
  }

  if (!context.enabled) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={Info}
          title="Módulo Telegram desativado"
          description="Habilite TELEGRAM_ENABLED=true na API para usar o módulo (Fase 1: exclusivo para administradores)."
        />
      </Card>
    )
  }

  const rulesUrl = context.rulesDocUrl || '/telegram-regras-conexao.html'
  const webhookBaseIsHttps = context.publicWebhookBaseUrl.trim().toLowerCase().startsWith('https://')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-ink">Telegram</h1>
            <Badge variant="info">
              <ShieldCheck className="size-3.5" aria-hidden /> Admin-only
            </Badge>
            <Badge variant={context.provider === 'botapi' ? 'success' : 'warning'}>
              Provedor: {context.provider}
            </Badge>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Módulo independente ligado às plataformas ativas do plano. Cada administrador conecta o próprio bot
            (Bot API oficial) e escolhe os grupos/canais que podem receber ofertas. Usuários comuns não veem este recurso.
          </p>
        </div>
        <a
          href={rulesUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-hover"
        >
          <ExternalLink className="size-4" aria-hidden />
          Regras de conexão
        </a>
      </div>

      {/* Avisos de configuração */}
      <div className="space-y-2">
        {context.provider !== 'botapi' && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <p>
              O provedor <strong>mock</strong> está ativo (desenvolvimento/testes): nenhum envio real ao Telegram é feito.
              Em produção configure <code className="rounded bg-hover px-1">TELEGRAM_PROVIDER=botapi</code>.
            </p>
          </div>
        )}
        {!webhookBaseIsHttps && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <p>
              <code className="rounded bg-hover px-1">PUBLIC_API_URL</code> não está definida com{' '}
              <strong>https://</strong>. O Telegram exige URL pública HTTPS para o webhook — sem isso o botão
              &ldquo;Webhook&rdquo; responderá erro no provedor oficial.
            </p>
          </div>
        )}
      </div>

      {/* Resumo de limites/planos */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Conexões Telegram do plano</p>
          <p className="mt-1 text-2xl font-bold text-ink">{context.telegramConnectionsLimit}</p>
          <p className="mt-0.5 text-xs text-muted">{context.accountsCount} bot(s) conectado(s)</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Cota diária por chat</p>
          <p className="mt-1 text-2xl font-bold text-ink">{context.limits.dailyPerGroup}</p>
          <p className="mt-0.5 text-xs text-muted">intervalo mínimo de {context.limits.minGapMinutes ?? 30} min</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Envios por hora (bot)</p>
          <p className="mt-1 text-2xl font-bold text-ink">{context.limits.perHour}</p>
          <p className="mt-0.5 text-xs text-muted">hard cap oficial: 20/min por grupo · 1/s por chat</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Teto global diário</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {(context.limits.dailyUserTotal ?? 0) > 0 ? context.limits.dailyUserTotal : 'Sem teto'}
          </p>
          <p className="mt-0.5 text-xs text-muted">compartilhado com WhatsApp</p>
        </Card>
      </div>

      {/* Bots conectados */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">Bots conectados</h3>
            <p className="text-xs text-muted">
              Crie o bot no @BotFather, copie o token e conecte aqui. O token fica cifrado no banco e nunca é exibido.
            </p>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            disabled={context.telegramConnectionsLimit > 0 && accounts.length >= context.telegramConnectionsLimit}
          >
            <Plus className="size-4" aria-hidden />
            Conectar bot
          </Button>
        </div>

        {accountsQuery.isLoading ? (
          <Skeleton className="h-28 w-full" />
        ) : accounts.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              icon={Bot}
              title="Nenhum bot Telegram conectado"
              description="Conecte um bot criado no @BotFather para começar. Consulte as regras de conexão no botão acima."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  Conectar bot
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-3">
            {accounts.map((account) => (
              <AccountCard
                key={account.telegramAccountId}
                account={account}
                active={account.telegramAccountId === activeAccountId}
                onSelect={() => {
                  setSelectedAccountId(account.telegramAccountId)
                  setSelectedGroupIds([])
                  setPreview(null)
                  setSendResult(null)
                }}
                onRemove={() => setRemoveTarget(account)}
                onRegisterWebhook={() => registerWebhook.mutate(account.telegramAccountId)}
                registeringWebhook={registerWebhook.isPending && webhookAccountId === account.telegramAccountId}
              />
            ))}
          </div>
        )}
      </section>

      {activeAccount && (
        <>
          {/* Grupos / chats do bot selecionado */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-ink">
                  Grupos, supergrupos e canais de @{activeAccount.botUsername}
                </h3>
                <p className="text-xs text-muted">
                  Adicione o bot ao chat (como administrador em canais/grupos restritos). O chat aparece pelos updates
                  do webhook ou pelo cadastro manual por @username, link t.me ou chat_id.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => syncGroups.mutate()}
                  loading={syncGroups.isPending}
                  disabled={groups.length === 0}
                >
                  <RefreshCw className="size-4" aria-hidden />
                  Sincronizar
                </Button>
                <Button onClick={() => setRegisterGroupOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  Adicionar chat
                </Button>
              </div>
            </div>

            <Card className="p-0">
              {groupsQuery.isLoading ? (
                <div className="p-4">
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : groups.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Users}
                    title="Nenhum chat conhecido por este bot"
                    description="Adicione o bot a um grupo/canal e aguarde o update do webhook, ou cadastre manualmente informando @username, link público t.me/... ou chat_id."
                    action={
                      <Button onClick={() => setRegisterGroupOpen(true)}>
                        <Plus className="size-4" aria-hidden />
                        Adicionar chat
                      </Button>
                    }
                  />
                </div>
              ) : (
                <Table>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className={`${tableCellClass} pl-4`}>Chat</th>
                      <th className={tableCellClass}>Tipo</th>
                      <th className={tableCellClass}>Membros</th>
                      <th className={tableCellClass}>Bot admin</th>
                      <th className={tableCellClass}>Status</th>
                      <th className={`${tableCellClass} pr-4`}>Receber ofertas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group: ITelegramGroupView) => {
                      const status = GROUP_STATUS[group.status]
                      const isActive = group.status === 'ACTIVE'
                      return (
                        <tr key={group.telegramGroupId} className={tableRowClass}>
                          <td className={`${tableCellClass} pl-4`}>
                            <p className="font-semibold text-ink">{group.title}</p>
                            <p className="text-xs text-muted">
                              {group.username ? `@${group.username} · ` : ''}
                              {group.externalChatId}
                            </p>
                          </td>
                          <td className={`${tableCellClass} text-muted`}>
                            {CHAT_TYPE_LABELS[group.chatType] ?? group.chatType}
                          </td>
                          <td className={`${tableCellClass} text-muted`}>{group.memberCount}</td>
                          <td className={`${tableCellClass}`}>
                            {group.botIsAdmin === true ? (
                              <Badge variant="success">Sim</Badge>
                            ) : group.botIsAdmin === false ? (
                              <Badge variant="warning">Não</Badge>
                            ) : (
                              <span className="text-xs text-muted">Desconhecido</span>
                            )}
                          </td>
                          <td className={`${tableCellClass}`}>
                            <Badge variant={status.variant}>{status.label}</Badge>
                          </td>
                          <td className={`${tableCellClass} pr-4`}>
                            <div className="flex items-center gap-2">
                              <Toggle
                                checked={group.sendOffers}
                                disabled={!isActive || updateGroup.isPending}
                                onChange={(checked) =>
                                  updateGroup.mutate({
                                    telegramGroupId: group.telegramGroupId,
                                    patch: { sendOffers: checked },
                                  })
                                }
                                label={`Receber ofertas em ${group.title}`}
                              />
                              <span className="text-xs text-muted">{group.sendOffers ? 'Sim' : 'Não'}</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </Table>
              )}
            </Card>
          </section>

          {/* Uso / limites */}
          <section className="grid gap-3 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-ink">Uso de hoje</h3>
                <Button variant="ghost" onClick={() => void usageQuery.refetch()} aria-label="Atualizar uso">
                  <RefreshCw className="size-4" aria-hidden />
                </Button>
              </div>
              {usageQuery.isLoading ? (
                <Skeleton className="mt-3 h-24 w-full" />
              ) : usageQuery.data ? (
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-muted">Envios do bot nesta hora</span>
                    <span className="font-semibold text-ink">
                      {usageQuery.data.throttleCountThisHour} / {usageQuery.data.limits.perHour}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-muted">Total do usuário hoje (WhatsApp + Telegram)</span>
                    <span className="font-semibold text-ink">
                      {usageQuery.data.userTotalToday}
                      {(usageQuery.data.limits.dailyUserTotal ?? 0) > 0
                        ? ` / ${usageQuery.data.limits.dailyUserTotal}`
                        : ' (sem teto)'}
                    </span>
                  </div>
                  <div className="border-t border-line pt-2">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Por chat</p>
                    {usageQuery.data.chats.length === 0 ? (
                      <p className="text-xs text-muted">Sem chats cadastrados.</p>
                    ) : (
                      <ul className="space-y-1">
                        {usageQuery.data.chats.map((chat) => (
                          <li key={chat.telegramGroupId} className="flex justify-between gap-4 text-xs">
                            <span className="truncate text-muted">{chat.title}</span>
                            <span className="shrink-0 font-semibold text-ink">
                              {chat.countToday} / {usageQuery.data.limits.dailyPerGroup}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted">Não foi possível carregar o uso.</p>
              )}
            </Card>

            {/* Envio manual */}
            <Card className="p-5">
              <h3 className="text-base font-bold text-ink">Envio manual</h3>
              <p className="mt-0.5 text-xs text-muted">
                Envia para os chats selecionados respeitando assinatura, limites do plano, cota/throttle/gap. Padrão de
                oferta: link preview; imagem é enviada só quando informada aqui (não fica no banco).
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="mb-1.5 text-sm font-medium text-ink">
                    Chats {groups.length > 0 ? `(${validSelectedGroupIds.length} selecionado(s))` : ''}
                  </p>
                  {groups.length === 0 ? (
                    <p className="text-xs text-muted">Cadastre um chat acima para poder enviar.</p>
                  ) : (
                    <>
                    <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
                      {groups.map((group) => {
                        const disabled = group.status !== 'ACTIVE'
                        return (
                          <label
                            key={group.telegramGroupId}
                            className={`flex items-center gap-2 rounded px-1.5 py-1 text-sm ${
                              disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-hover'
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="size-4 accent-[var(--color-primary)]"
                              disabled={disabled}
                              checked={validSelectedGroupIds.includes(group.telegramGroupId)}
                              onChange={(event) => toggleGroup(group.telegramGroupId, event.target.checked)}
                            />
                            <span className="truncate">{group.title}</span>
                            {group.status !== 'ACTIVE' && (
                              <span className="ml-auto text-[10px] uppercase text-muted">indisponível</span>
                            )}
                          </label>
                        )
                      })}
                    </div>
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        className="text-xs font-semibold text-primary hover:underline"
                        onClick={() =>
                          setSelectedGroupIds(groups.filter((group) => group.status === 'ACTIVE').map((group) => group.telegramGroupId))
                        }
                      >
                        Selecionar todos ativos
                      </button>
                      <button
                        type="button"
                        className="text-xs font-semibold text-muted hover:underline"
                        onClick={() => setSelectedGroupIds([])}
                      >
                        Limpar
                      </button>
                    </div>
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="telegram-message-text" className="mb-1.5 block text-sm font-medium text-ink">
                    Mensagem
                  </label>
                  <textarea
                    id="telegram-message-text"
                    rows={4}
                    maxLength={8000}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Texto da mensagem (até 4.096 caracteres; links longos são truncados pelo provedor)"
                    className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="mt-1 text-right text-[11px] text-muted">{text.length} caractere(s)</p>
                </div>

                <InputField
                  label="URL pública da imagem (opcional — envia como foto)"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="https://..."
                  hint="A imagem NÃO é armazenada: apenas a URL é usada no disparo."
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Formatação"
                    options={parseModeOptions()}
                    value={parseMode}
                    onChange={setParseMode}
                  />
                  <Select
                    label="Plataforma da oferta (opcional)"
                    options={marketplaceOptions}
                    value={marketplace}
                    onChange={setMarketplace}
                    emptyMessage="Nenhuma plataforma ativa."
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--color-primary)]"
                    checked={disableNotification}
                    onChange={(event) => setDisableNotification(event.target.checked)}
                  />
                  Enviar sem notificação sonora
                </label>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => previewSend.mutate()}
                    loading={previewSend.isPending}
                    disabled={validSelectedGroupIds.length === 0}
                  >
                    Verificar limites
                  </Button>
                  <Button
                    onClick={() => sendMessage.mutate()}
                    loading={sendMessage.isPending}
                    disabled={validSelectedGroupIds.length === 0 || text.trim().length === 0}
                  >
                    <Send className="size-4" aria-hidden />
                    Enviar
                  </Button>
                </div>

                {preview && (
                  <div className="rounded-lg border border-line bg-canvas p-3 text-xs">
                    <p className="font-semibold text-ink">Prévia dos limites</p>
                    <p className="mt-1 text-muted">
                      Elegíveis: {preview.eligibleGroups.length} · Bloqueados: {preview.blockedGroups.length}
                      {preview.throttled ? ' · Throttle por hora atingido' : ''}
                    </p>
                    {preview.eligibleGroups.length > 0 && (
                      <p className="mt-1 text-success">
                        Podem receber: {preview.eligibleGroups.map((group) => group.title).join(', ')}
                      </p>
                    )}
                    {preview.blockedGroups.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-warning">
                        {preview.blockedGroups.map((group) => (
                          <li key={group.telegramGroupId}>
                            {group.title}: {reasonLabel(group.reason)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {sendResult && (
                  <div className="rounded-lg border border-line bg-canvas p-3 text-xs">
                    <p className="font-semibold text-ink">
                      Resultado: {sendResult.sent} enviado(s), {sendResult.failed} falha(s), {sendResult.blocked} bloqueado(s)
                    </p>
                    <ul className="mt-2 space-y-1">
                      {sendResult.groups.map((item) => (
                        <li key={item.telegramGroupId} className="flex items-start gap-1.5">
                          {item.status === 'SENT' ? (
                            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                          ) : (
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                          )}
                          <span>
                            <strong className="text-ink">{item.title}</strong>:{' '}
                            {item.status === 'SENT'
                              ? 'enviado'
                              : item.status === 'BLOCKED'
                                ? `bloqueado (${reasonLabel(item.reason)})`
                                : `falhou${item.errorMessage ? ` — ${item.errorMessage}` : ''}${
                                    item.errorCode ? ` [${item.errorCode}]` : ''
                                  }`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          </section>
        </>
      )}

      {/* Modal: conectar bot */}
      <Modal
        open={createOpen}
        title="Conectar bot Telegram"
        description="Use o token oficial entregue pelo @BotFather. Ele será cifrado no banco e não será exibido novamente."
        onClose={() => {
          if (!createAccount.isPending) setCreateOpen(false)
        }}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!token.trim()) return
            createAccount.mutate()
          }}
        >
          <InputField
            label="Token do bot"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="123456789:AA..."
            autoComplete="off"
            spellCheck={false}
            hint="Formato: números:letras (ex.: 123456789:AAH...). Crie/obtenha em @BotFather → /newbot ou /token."
            required
          />
          <InputField
            label="Nome de exibição (opcional)"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Ex.: Ofertas Vupia"
            maxLength={80}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={createAccount.isPending}
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={createAccount.isPending} disabled={!token.trim()}>
              Validar e conectar
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: adicionar chat */}
      <Modal
        open={registerGroupOpen}
        title="Adicionar chat ao bot"
        description="Informe @username, link público t.me/... ou chat_id numérico (ex.: -1001234567890). O bot precisa já estar no chat."
        onClose={() => {
          if (!registerGroup.isPending) setRegisterGroupOpen(false)
        }}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!groupChatId.trim()) return
            registerGroup.mutate()
          }}
        >
          <InputField
            label="@username, t.me/... ou chat_id"
            value={groupChatId}
            onChange={(event) => setGroupChatId(event.target.value)}
            placeholder="@meu_grupo ou -1001234567890"
            autoComplete="off"
            spellCheck={false}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={registerGroup.isPending}
              onClick={() => setRegisterGroupOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={registerGroup.isPending} disabled={!groupChatId.trim()}>
              Consultar e vincular
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmação: remover bot */}
      <AlertDialog
        open={Boolean(removeTarget)}
        title="Remover bot Telegram"
        description={
          removeTarget
            ? `Remover @${removeTarget.botUsername}? O webhook será apagado (quando suportado) e os chats vinculados a este bot serão desativados. Envios param imediatamente.`
            : undefined
        }
        confirmLabel="Remover bot"
        variant="danger"
        loading={deleteAccount.isPending}
        onConfirm={() => {
          if (removeTarget) deleteAccount.mutate(removeTarget.telegramAccountId)
        }}
        onClose={() => {
          if (!deleteAccount.isPending) setRemoveTarget(null)
        }}
      />
    </div>
  )
}
