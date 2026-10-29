import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Ban, CheckCircle2, Clock, MessageCircle, Play, RefreshCw, Search, Send, Smartphone, Users } from 'lucide-react'
import { toast } from 'sonner'
import Card from '../../../components/ui/Card.tsx'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import { whatsappBroadcastApi } from '../../../services/whatsappBroadcastApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type {
  WhatsappBroadcastItemStatus,
  WhatsappBroadcastStatus,
} from '../../../types/whatsappBroadcast.ts'
import { estimateBroadcastQueue, formatBroadcastDateTime as formatDateTime } from '../whatsappBroadcastFormat.ts'

// ============================================================================
// Admin — COMUNICADO via WhatsApp.
//
// A mensagem sai do número da VUPIA (remetente configurado na API) para o
// telefone de cada usuário, com intervalo aleatório (jitter) e janela 6h–20h.
// Prévia obrigatória antes de criar: mostra quantos recebem e a mensagem exata.
// ============================================================================

const STATUS_META: Record<WhatsappBroadcastStatus, { label: string; variant: 'neutral' | 'success' | 'warning' | 'danger' }> = {
  DRAFT: { label: 'Rascunho', variant: 'neutral' },
  RUNNING: { label: 'Em andamento', variant: 'warning' },
  PAUSED: { label: 'Pausado', variant: 'danger' },
  COMPLETED: { label: 'Concluído', variant: 'success' },
  CANCELLED: { label: 'Cancelado', variant: 'neutral' },
}

const ITEM_META: Record<WhatsappBroadcastItemStatus, { label: string; variant: 'neutral' | 'success' | 'warning' | 'danger' }> = {
  PENDING: { label: 'Na fila', variant: 'neutral' },
  SENT: { label: 'Enviado', variant: 'success' },
  FAILED: { label: 'Falhou', variant: 'danger' },
  SKIPPED: { label: 'Pulado', variant: 'warning' },
  CANCELLED: { label: 'Cancelado', variant: 'neutral' },
}

const MESSAGE_MAX = 4000
const EXAMPLE_MESSAGE = `Oi {{primeiro_nome}}! 👋

A *Shopee* mudou na Vupia: agora a conexão é pela *API oficial* (App ID + Senha).
Leva 2 min e evita comissão perdida:
https://app.vupia.com.br/settings/platforms

Dúvidas? suporte@vupia.com.br`

function hourOptions() {
  return Array.from({ length: 24 }, (_, hour) => ({ value: String(hour), label: `${String(hour).padStart(2, '0')}h` }))
}

export default function WhatsAppBroadcastPage() {
  const queryClient = useQueryClient()

  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [audience, setAudience] = useState<'all' | 'selected'>('all')
  const [selectedUsers, setSelectedUsers] = useState<Array<{ userId: string; name: string; email: string }>>([])
  const [userSearch, setUserSearch] = useState('')
  const [minMinutes, setMinMinutes] = useState('0')
  const [maxMinutes, setMaxMinutes] = useState('3')
  const [windowStart, setWindowStart] = useState('6')
  const [windowEnd, setWindowEnd] = useState('20')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const list = useQuery({
    queryKey: ['admin', 'whatsapp-broadcasts'],
    queryFn: () => whatsappBroadcastApi.list({ limit: 20 }),
    refetchInterval: 15_000,
  })

  // Lista de destinatários (todos os usuários, com status e conexão do WhatsApp).
  const recipients = useQuery({
    queryKey: ['admin', 'whatsapp-recipients', userSearch],
    queryFn: () => whatsappBroadcastApi.recipients({ search: userSearch.trim() || undefined, limit: 200 }),
  })

  const detail = useQuery({
    queryKey: ['admin', 'whatsapp-broadcast', detailId],
    queryFn: () => whatsappBroadcastApi.detail(String(detailId), { limit: 100 }),
    enabled: Boolean(detailId),
    refetchInterval: 15_000,
  })

  const preview = useMutation({
    mutationFn: () =>
      whatsappBroadcastApi.preview({
        messageTemplate: message,
        targets: audience,
        ...(audience === 'selected' ? { selectedUserIds: selectedUsers.map((user) => user.userId) } : {}),
      }),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const create = useMutation({
    mutationFn: () =>
      whatsappBroadcastApi.create({
        title: title.trim() || null,
        messageTemplate: message,
        imageUrl: imageUrl.trim() || null,
        targets: audience,
        ...(audience === 'selected' ? { selectedUserIds: selectedUsers.map((user) => user.userId) } : {}),
        delayMinMs: Math.max(0, Number(minMinutes) || 0) * 60_000,
        delayMaxMs: Math.max(0, Number(maxMinutes) || 0) * 60_000,
        windowStartHour: Number(windowStart),
        windowEndHour: Number(windowEnd),
      }),
    onSuccess: (result) => {
      setConfirmOpen(false)
      toast.success(`Comunicado criado para ${result.recipients} usuário(s).`)
      setTitle('')
      setMessage('')
      setImageUrl('')
      setSelectedUsers([])
      preview.reset()
      void queryClient.invalidateQueries({ queryKey: ['admin', 'whatsapp-broadcasts'] })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const cancel = useMutation({
    mutationFn: (broadcastId: string) => whatsappBroadcastApi.cancel(broadcastId),
    onSuccess: (result) => {
      toast.success(`${result.cancelled} envio(s) cancelado(s).`)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'whatsapp-broadcasts'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'whatsapp-broadcast', detailId] })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const resume = useMutation({
    mutationFn: (broadcastId: string) => whatsappBroadcastApi.resume(broadcastId),
    onSuccess: (result) => {
      toast.success(`${result.rescheduled} envio(s) reagendado(s).`)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'whatsapp-broadcasts'] })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const canPreview = message.trim().length >= 10 && !preview.isPending
  const canCreate = canPreview && (audience === 'all' || selectedUsers.length > 0) && !create.isPending

  const estimated = useMemo(() => {
    if (!preview.data) return null
    return estimateBroadcastQueue(preview.data.recipients, Number(minMinutes) || 0, Number(maxMinutes) || 0)
  }, [preview.data, minMinutes, maxMinutes])

  function toggleUser(user: { userId: string; name: string; email: string }) {
    setSelectedUsers((current) =>
      current.some((item) => item.userId === user.userId)
        ? current.filter((item) => item.userId !== user.userId)
        : [...current, user],
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Comunicado no WhatsApp</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Envia um aviso <strong>do número da Vupia</strong> para cada usuário com telefone, em fila e com intervalo
            aleatório. Não consome a cota de envios do cliente.
          </p>
        </div>
        <Button variant="ghost" onClick={() => void list.refetch()} loading={list.isFetching}>
          <RefreshCw className="size-4" aria-hidden />
          Atualizar
        </Button>
      </div>

      {recipients.data ? (
        recipients.data.senderReady && recipients.data.sender ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-sm">
            <Smartphone className="size-4 text-muted" aria-hidden />
            <span className="text-muted">Enviando de:</span>
            <span className="font-medium text-ink">{recipients.data.sender.instanceName}</span>
            {recipients.data.sender.phone ? <span className="text-muted">· {recipients.data.sender.phone}</span> : null}
            <Badge variant="success">conectado</Badge>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {recipients.data.sender
                ? `A conta remetente (${recipients.data.sender.instanceName}) está DESCONECTADA — reconecte o WhatsApp antes de enviar.`
                : 'Nenhuma conta remetente configurada. Defina WHATSAPP_BROADCAST_SENDER_ACCOUNT_ID na API com o whatsappAccountId do número da Vupia.'}
            </span>
          </div>
        )
      ) : null}

      <Card className="p-5">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              label="Título (interno, opcional)"
              placeholder="Ex.: Shopee — API oficial"
              value={title}
              maxLength={80}
              onChange={(event) => setTitle(event.target.value)}
            />
            <InputField
              label="Imagem (opcional)"
              placeholder="https://…/banner.png"
              hint="Vai como mídia: o texto abaixo vira a legenda da imagem."
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-end justify-between gap-2">
              <label htmlFor="broadcast-message" className="block text-sm font-medium text-ink">
                Mensagem
              </label>
              <span className={`text-xs ${message.length > MESSAGE_MAX ? 'text-danger' : 'text-muted'}`}>
                {message.length}/{MESSAGE_MAX}
              </span>
            </div>
            <textarea
              id="broadcast-message"
              className="h-40 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
              placeholder={EXAMPLE_MESSAGE}
              value={message}
              maxLength={MESSAGE_MAX}
              onChange={(event) => setMessage(event.target.value)}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>
                <code className="rounded bg-surface-2 px-1">*negrito*</code>&nbsp;
                <code className="rounded bg-surface-2 px-1">_itálico_</code>&nbsp;
                <code className="rounded bg-surface-2 px-1">~riscado~</code>
              </span>
              <span>
                Variáveis: <code className="rounded bg-surface-2 px-1">{'{{primeiro_nome}}'}</code>{' '}
                <code className="rounded bg-surface-2 px-1">{'{{nome}}'}</code>{' '}
                <code className="rounded bg-surface-2 px-1">{'{{email}}'}</code>
              </span>
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => setMessage(EXAMPLE_MESSAGE)}
              >
                Usar exemplo
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Público"
              value={audience}
              onChange={(value) => setAudience(value as 'all' | 'selected')}
              options={[
                { value: 'all', label: 'Todos com telefone' },
                { value: 'selected', label: 'Selecionar usuários' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Intervalo mín."
                value={minMinutes}
                onChange={setMinMinutes}
                options={['0', '1', '2', '3', '5', '10'].map((value) => ({ value, label: `${value} min` }))}
              />
              <Select
                label="Intervalo máx."
                value={maxMinutes}
                onChange={setMaxMinutes}
                options={['0', '1', '2', '3', '5', '10'].map((value) => ({ value, label: `${value} min` }))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Enviar a partir de" value={windowStart} onChange={setWindowStart} options={hourOptions()} />
            <Select label="Enviar até" value={windowEnd} onChange={setWindowEnd} options={hourOptions()} />
          </div>

          {audience === 'selected' ? (
            <div className="rounded-lg border border-line bg-surface-2/40 p-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-[240px] flex-1">
                  <InputField
                    label="Buscar usuário"
                    placeholder="nome, e-mail ou telefone"
                    icon={<Search className="size-4" aria-hidden />}
                    value={userSearch}
                    onChange={(event) => setUserSearch(event.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const eligible = (recipients.data?.items ?? []).filter((item) => item.eligible)
                      const allSelected = eligible.every((item) =>
                        selectedUsers.some((selected) => selected.userId === item.userId),
                      )
                      if (allSelected) {
                        setSelectedUsers((current) =>
                          current.filter((selected) => !eligible.some((item) => item.userId === selected.userId)),
                        )
                        return
                      }
                      setSelectedUsers((current) => {
                        const merged = [...current]
                        for (const item of eligible) {
                          if (!merged.some((selected) => selected.userId === item.userId)) {
                            merged.push({ userId: item.userId, name: item.name, email: item.email })
                          }
                        }
                        return merged
                      })
                    }}
                  >
                    {recipients.isFetching ? 'Carregando…' : 'Selecionar todos os elegíveis'}
                  </Button>
                  {selectedUsers.length > 0 && (
                    <Button variant="ghost" className="text-danger" onClick={() => setSelectedUsers([])}>
                      Limpar ({selectedUsers.length})
                    </Button>
                  )}
                </div>
              </div>

              {selectedUsers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedUsers.map((user) => (
                    <button
                      key={user.userId}
                      type="button"
                      onClick={() => toggleUser(user)}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                      title="Remover"
                    >
                      {user.name || user.email}
                      <span aria-hidden>×</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-line bg-surface">
                {recipients.isLoading ? (
                  <p className="px-3 py-4 text-sm text-muted">Carregando usuários…</p>
                ) : (recipients.data?.items.length ?? 0) === 0 ? (
                  <p className="px-3 py-4 text-sm text-muted">Nenhum usuário encontrado.</p>
                ) : (
                  <ul className="divide-y divide-line/60">
                    {(recipients.data?.items ?? []).map((item) => {
                      const checked = selectedUsers.some((selected) => selected.userId === item.userId)
                      const whatsapp =
                        item.whatsappStatus === 'CONNECTED'
                          ? { label: 'WhatsApp conectado', variant: 'success' as const }
                          : item.whatsappStatus === 'DISCONNECTED'
                            ? { label: 'WhatsApp desconectado', variant: 'warning' as const }
                            : { label: 'Sem WhatsApp', variant: 'neutral' as const }
                      return (
                        <li key={item.userId}>
                          <label
                            className={`flex items-start gap-3 px-3 py-2.5 text-sm ${
                              item.eligible ? 'cursor-pointer hover:bg-surface-2' : 'cursor-not-allowed opacity-70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="mt-1 size-4 accent-[var(--color-primary)]"
                              checked={checked}
                              disabled={!item.eligible}
                              onChange={() =>
                                toggleUser({ userId: item.userId, name: item.name, email: item.email })
                              }
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-medium text-ink">{item.name}</span>
                                <Badge variant={item.status === 'A' ? 'success' : 'neutral'}>
                                  {item.status === 'A' ? 'Ativo' : 'Inativo'}
                                </Badge>
                                <Badge variant={whatsapp.variant}>{whatsapp.label}</Badge>
                                {item.phone ? (
                                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                                    <Smartphone className="size-3" aria-hidden />
                                    {item.phone}
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-muted">{item.email}</span>
                              {!item.eligible && item.reason ? (
                                <span className="mt-0.5 block text-xs text-danger">{item.reason}</span>
                              ) : null}
                            </span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {recipients.data?.total ?? 0} usuário(s) no total · só os elegíveis podem ser marcados.
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => preview.mutate()} loading={preview.isPending} disabled={!canPreview}>
              <MessageCircle className="size-4" aria-hidden />
              Pré-visualizar
            </Button>
            <Button onClick={() => setConfirmOpen(true)} disabled={!canCreate}>
              <Send className="size-4" aria-hidden />
              Criar comunicado
            </Button>
            {preview.data ? (
              <span className="text-xs text-muted">
                {preview.data.recipients} recebem · {preview.data.skipped} ficam de fora
                {estimated ? ` · fila ${estimated}` : ''}
              </span>
            ) : null}
          </div>

          {preview.data ? (
            <div className="rounded-lg border border-line bg-surface-2/40 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Como o 1º destinatário recebe
              </p>
              {preview.data.sample ? (
                <div className="max-w-md rounded-2xl rounded-tl-sm border border-line bg-surface px-3 py-2 text-sm text-ink">
                  <p className="mb-1 text-[11px] font-semibold text-muted">
                    Vupia · para {preview.data.sample.name ?? preview.data.sample.email ?? '—'}
                  </p>
                  {imageUrl.trim() ? (
                    <p className="mb-1 text-[11px] italic text-muted">[imagem: {imageUrl.trim()}]</p>
                  ) : null}
                  <p className="whitespace-pre-wrap break-words">{preview.data.sample.message}</p>
                </div>
              ) : (
                <p className="text-sm text-muted">Nenhum destinatário elegível com a seleção atual.</p>
              )}
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Users className="size-4 text-muted" aria-hidden />
          <h2 className="text-sm font-semibold text-ink">Comunicados</h2>
        </div>
        {list.isLoading ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : (list.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="Nenhum comunicado ainda"
            description="Preencha a mensagem, pré-visualize e crie o primeiro comunicado."
          />
        ) : (
          <Table>
            <thead>
              <tr className={tableHeadClass}>
                <th className={`${tableCellClass} text-left`}>Comunicado</th>
                <th className={`${tableCellClass} text-left`}>Progresso</th>
                <th className={`${tableCellClass} text-left`}>Janela</th>
                <th className={`${tableCellClass} text-left`}>Status</th>
                <th className={`${tableCellClass} text-right`}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((item) => (
                <tr key={item.broadcastId} className={tableRowClass}>
                  <td className={tableCellClass}>
                    <button
                      type="button"
                      className="text-left font-medium text-ink hover:text-primary"
                      onClick={() => setDetailId(item.broadcastId)}
                    >
                      {item.title || item.messageTemplate.slice(0, 48)}
                    </button>
                    <p className="text-xs text-muted">criado {formatDateTime(item.createdAt)}</p>
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-sm text-ink">
                      {item.stats.sent}/{item.stats.total}
                    </span>
                    <p className="text-xs text-muted">
                      {item.stats.pending} na fila · {item.stats.failed} falhas
                    </p>
                  </td>
                  <td className={tableCellClass}>
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Clock className="size-3.5" aria-hidden />
                      {item.windowStartHour === null ? '24h' : `${item.windowStartHour}h–${item.windowEndHour}h`}
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={STATUS_META[item.status].variant}>{STATUS_META[item.status].label}</Badge>
                    {item.pauseReason ? <p className="mt-1 text-xs text-danger">{item.pauseReason}</p> : null}
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" onClick={() => setDetailId(item.broadcastId)}>
                        Detalhes
                      </Button>
                      {item.status === 'PAUSED' && (
                        <Button variant="outline" onClick={() => resume.mutate(item.broadcastId)}>
                          <Play className="size-3.5" aria-hidden />
                          Retomar
                        </Button>
                      )}
                      {(item.status === 'RUNNING' || item.status === 'PAUSED') && (
                        <Button
                         
                          variant="ghost"
                          className="text-danger"
                          onClick={() => cancel.mutate(item.broadcastId)}
                        >
                          <Ban className="size-3.5" aria-hidden />
                          Cancelar
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Criar comunicado?">
        <div className="space-y-4 text-sm text-ink">
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              As mensagens saem <strong>do número da Vupia</strong> e vão para o WhatsApp dos usuários. Depois de criado,
              a fila começa e só dá para cancelar o que ainda não foi enviado.
            </p>
          </div>
          <ul className="space-y-1">
            <li>
              <strong>Destinatários:</strong> {preview.data?.recipients ?? 0}
            </li>
            <li>
              <strong>Ficam de fora:</strong> {preview.data?.skipped ?? 0} (sem telefone)
            </li>
            <li>
              <strong>Intervalo:</strong> {minMinutes}–{maxMinutes} min · <strong>fila:</strong> {estimated ?? '—'}
            </li>
            <li>
              <strong>Janela:</strong> {windowStart}h às {windowEnd}h
            </li>
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Voltar
            </Button>
            <Button onClick={() => create.mutate()} loading={create.isPending}>
              <CheckCircle2 className="size-4" aria-hidden />
              Criar e iniciar
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detail.data?.broadcast.title || 'Detalhes do comunicado'}
      >
        {detail.isLoading || !detail.data ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Badge variant={STATUS_META[detail.data.broadcast.status].variant}>
                {STATUS_META[detail.data.broadcast.status].label}
              </Badge>
              <span className="text-muted">
                {detail.data.broadcast.stats.sent}/{detail.data.broadcast.stats.total} enviados ·{' '}
                {detail.data.broadcast.stats.pending} na fila · {detail.data.broadcast.stats.failed} falhas
              </span>
            </div>
            <div className="rounded-lg border border-line bg-surface-2/40 p-3 text-sm whitespace-pre-wrap">
              {detail.data.broadcast.messageTemplate}
            </div>
            <Table>
              <thead>
                <tr className={tableHeadClass}>
                  <th className={`${tableCellClass} text-left`}>#</th>
                  <th className={`${tableCellClass} text-left`}>Usuário</th>
                  <th className={`${tableCellClass} text-left`}>Telefone</th>
                  <th className={`${tableCellClass} text-left`}>Agendado</th>
                  <th className={`${tableCellClass} text-left`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {detail.data.items.map((item) => (
                  <tr key={item.itemId} className={tableRowClass}>
                    <td className={`${tableCellClass} text-muted`}>{item.position + 1}</td>
                    <td className={tableCellClass}>
                      <span className="font-medium text-ink">{item.name ?? '—'}</span>
                      <p className="text-xs text-muted">{item.email ?? ''}</p>
                    </td>
                    <td className={tableCellClass}>
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Smartphone className="size-3.5" aria-hidden />
                        {item.phoneNumber ?? '—'}
                      </span>
                    </td>
                    <td className={`${tableCellClass} text-xs text-muted`}>{formatDateTime(item.scheduledAt)}</td>
                    <td className={tableCellClass}>
                      <Badge variant={ITEM_META[item.status].variant}>{ITEM_META[item.status].label}</Badge>
                      {item.errorMessage ? <p className="mt-1 text-xs text-danger">{item.errorMessage}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Modal>
    </div>
  )
}
