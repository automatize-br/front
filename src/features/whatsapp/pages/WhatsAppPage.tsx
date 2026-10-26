import { useState } from 'react'
import { Link } from 'react-router-dom'
import { safeImageUrl } from '../../../utils/urlSafety.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  Smartphone,
  Trash2,
  Unplug,
  Zap,
} from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { whatsappApi } from '../../../services/whatsappApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatDate } from '../../../utils/format.ts'
import type { IWhatsappAccountView, WhatsappAccountStatus } from '../../../types/whatsapp.ts'

// ============================================================================
// WhatsApp — instâncias conectadas (QR, status, capacidades, sync de grupos).
// Com o provider mock a conexão é aprovada sozinha em ~10s (poll de 3s aqui).
// ============================================================================

// Normaliza "Nome de exibição" → identificador da instância: sem acentos,
// minúsculas, espaços → "_", demais caracteres especiais removidos.
const INSTANCE_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{2,39}$/

function normalizeInstanceName(value: string): string {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/_{2,}/g, '_')
  // 3-40 chars, sem separador nas pontas (mesma régua do backend)
  return slug.replace(/^[_-]+/, '').slice(0, 40).replace(/[_-]+$/, '')
}

const STATUS_BADGES: Record<WhatsappAccountStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  CONNECTED: { label: 'Conectado', variant: 'success' },
  CONNECTING: { label: 'Conectando', variant: 'warning' },
  DISCONNECTED: { label: 'Desconectado', variant: 'neutral' },
  ERROR: { label: 'Erro', variant: 'danger' },
  EXPIRED: { label: 'Expirado', variant: 'danger' },
}

// Ordem de exibição (conectadas primeiro).
const STATUS_ORDER: Record<WhatsappAccountStatus, number> = {
  CONNECTED: 0,
  CONNECTING: 1,
  DISCONNECTED: 2,
  ERROR: 3,
  EXPIRED: 4,
}

function AccountCard({ account }: { account: IWhatsappAccountView }) {
  const queryClient = useQueryClient()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] })
    void queryClient.invalidateQueries({ queryKey: ['groups'] })
    void queryClient.invalidateQueries({ queryKey: ['group-stats'] })
  }

  const sync = useMutation({
    mutationFn: () => whatsappApi.sync(account.whatsappAccountId),
    onSuccess: (result) => {
      invalidate()
      toast.success(`Sincronização concluída: ${result.created} novo(s), ${result.updated} atualizado(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const disconnect = useMutation({
    mutationFn: () => whatsappApi.disconnect(account.whatsappAccountId),
    onSuccess: () => {
      setConfirmDisconnect(false)
      invalidate()
      toast.success('Instância desconectada e removida (grupos incluídos).')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const reconnect = useMutation({
    mutationFn: () => whatsappApi.connect(account.whatsappAccountId),
    onSuccess: () => {
      invalidate()
      toast.info('Escaneie o novo QR Code para reconectar.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: () => whatsappApi.remove(account.whatsappAccountId),
    onSuccess: () => {
      setConfirmRemove(false)
      invalidate()
      toast.success('Instância removida.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const status = STATUS_BADGES[account.status]

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 items-center justify-center rounded-lg ${
              account.status === 'CONNECTED' ? 'bg-whatsapp/10 text-whatsapp' : 'bg-hover text-muted'
            }`}
          >
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink">
              {account.displayName || account.instanceName}
            </h2>
            <p className="text-xs text-muted">
              {account.phoneNumber ?? `instância: ${account.instanceName}`} · provider{' '}
              <span className="font-semibold">{account.provider}</span>
            </p>
          </div>
        </div>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      {/* QR enquanto conectando */}
      {account.status === 'CONNECTING' && account.qrImageUrl && (
        <div className="mt-4 flex flex-col items-center rounded-lg border border-line bg-canvas p-4">
          <img src={safeImageUrl(account.qrImageUrl)} alt="QR Code para conectar o WhatsApp" className="size-72 rounded" />
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <QrCode className="size-3.5" aria-hidden />
            Escaneie com o WhatsApp — no modo mock a conexão é aprovada automaticamente em ~10s.
          </p>
        </div>
      )}

      {/* Capacidades */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {Object.entries(account.capabilities).map(([key, value]) => (
          <span
            key={key}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              value ? 'bg-success/10 text-success' : 'bg-hover text-muted line-through'
            }`}
          >
            {key.replace(/^supports/, '').replace(/([A-Z])/g, ' $1').trim()}
          </span>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted">
        <div>
          <dt>Grupos sincronizados</dt>
          <dd className="text-sm font-semibold text-ink">{account.groupsCount}</dd>
        </div>
        <div>
          <dt>Última sincronização</dt>
          <dd className="text-sm font-semibold text-ink">{formatDate(account.lastSyncAt)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <Button size="md" loading={sync.isPending} onClick={() => sync.mutate()}>
          <RefreshCw className="size-4" aria-hidden />
          Sincronizar grupos
        </Button>
        {account.status === 'CONNECTED' || account.status === 'CONNECTING' ? (
          // Desconectar REMOVE a instância + grupos (libera a vaga) → confirma antes.
          !confirmDisconnect ? (
            <Button size="md" variant="outline" onClick={() => setConfirmDisconnect(true)}>
              <Unplug className="size-4" aria-hidden />
              Desconectar
            </Button>
          ) : (
            <>
              <Button size="md" variant="danger" loading={disconnect.isPending} onClick={() => disconnect.mutate()}>
                Confirmar desconexão
              </Button>
              <Button size="md" variant="ghost" onClick={() => setConfirmDisconnect(false)}>
                Cancelar
              </Button>
            </>
          )
        ) : (
          <Button size="md" variant="outline" loading={reconnect.isPending} onClick={() => reconnect.mutate()}>
            <Zap className="size-4" aria-hidden />
            Reconectar
          </Button>
        )}
        {account.status !== 'CONNECTED' && account.status !== 'CONNECTING' && (
          !confirmRemove ? (
            <Button
              size="md"
              variant="outline"
              className="border-danger text-danger hover:bg-danger/5"
              onClick={() => setConfirmRemove(true)}
            >
              <Trash2 className="size-4" aria-hidden />
              Remover
            </Button>
          ) : (
            <>
              <Button size="md" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Confirmar remoção
              </Button>
              <Button size="md" variant="ghost" onClick={() => setConfirmRemove(false)}>
                Cancelar
              </Button>
            </>
          )
        )}
      </div>
    </Card>
  )
}

export default function WhatsAppPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [instanceToken, setInstanceToken] = useState('')

  // Nome da instância derivado do nome de exibição (usuário não digita o slug).
  const instanceName = normalizeInstanceName(displayName)

  const { data: accounts, isLoading } = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: whatsappApi.listAccounts,
    // Poll enquanto houver instância conectando (QR → CONNECTED). Contas
    // CONECTADAS também são revalidadas (60s): o provedor pode derrubar a sessão
    // sem o webhook chegar; o polling atualiza o card para "Desconectado".
    refetchInterval: (query) => {
      const list = query.state.data ?? []
      if (list.some((account: IWhatsappAccountView) => account.status === 'CONNECTING')) return 3000
      if (list.some((account: IWhatsappAccountView) => account.status === 'CONNECTED')) return 60_000
      return false
    },
  })

  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const effectiveLimit = planLimits?.effectiveWhatsappConnections ?? planLimits?.limits.whatsappConnections ?? 0
  const usedCount = accounts?.length ?? 0
  const atLimit = effectiveLimit > 0 && usedCount >= effectiveLimit

  const create = useMutation({
    mutationFn: () =>
      whatsappApi.createAccount(
        instanceName,
        displayName.trim(),
        instanceToken.trim() ? { instanceToken: instanceToken.trim() } : undefined,
      ),
    onSuccess: () => {
      setModalOpen(false)
      setDisplayName('')
      setInstanceToken('')
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] })
      toast.success('Instância criada — escaneie o QR Code (no mock, aprova sozinho em ~10s).')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">WhatsApp</h1>
          <p className="mt-1 text-sm text-muted">
            Conecte e gerencie suas instâncias de WhatsApp.{' '}
            {effectiveLimit > 0 && (
              <span className="font-semibold text-ink">
                {usedCount} de {effectiveLimit} {effectiveLimit === 1 ? 'número' : 'números'} cadastrado{effectiveLimit === 1 ? '' : 's'}.
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {atLimit && (
            <Link to="/store">
              <Button variant="outline">
                <Plus className="size-4" aria-hidden />
                Comprar número adicional
              </Button>
            </Link>
          )}
          <Button onClick={() => setModalOpen(true)} disabled={atLimit}>
            <Plus className="size-4" aria-hidden />
            Conectar WhatsApp
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-56 animate-pulse rounded-lg bg-hover" />
      ) : !accounts || accounts.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <MessageSquare className="size-10 text-muted" aria-hidden />
          <h2 className="text-sm font-bold text-ink">Nenhuma instância conectada</h2>
          <p className="max-w-sm text-sm text-muted">
            Conecte um número de WhatsApp para sincronizar seus grupos e começar a enviar ofertas.
          </p>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="size-4" aria-hidden />
            Conectar WhatsApp
          </Button>
        </Card>
      ) : (
        // Mostra TODAS as contas (inclusive desconectadas/em erro) — o usuário
        // precisa vê-las para reconectar ou remover (a remoção libera a vaga).
        <div className="grid gap-4 lg:grid-cols-2">
          {[...(accounts ?? [])]
            .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
            .map((account) => (
              <AccountCard key={account.whatsappAccountId} account={account} />
            ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Conectar WhatsApp"
        description="Dê um nome para a conexão e escaneie o QR Code gerado."
        onClose={() => setModalOpen(false)}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!displayName.trim()) {
              toast.error('Informe um nome para a conexão')
              return
            }
            if (!INSTANCE_NAME_PATTERN.test(instanceName)) {
              toast.error('O nome precisa gerar um identificador de 3 a 40 caracteres (letras, números, - ou _)')
              return
            }
            create.mutate()
          }}
        >
          <InputField
            label="Nome"
            placeholder="ex.: Maria WhatsApp"
            hint="Usamos este nome para identificar a conexão e os grupos."
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          {instanceName && (
            <p className="text-xs text-muted">
              Identificador: <span className="font-mono text-ink">{instanceName}</span>
            </p>
          )}
          <InputField
            label="Token da instância (opcional)"
            placeholder="ex.: 85bf0d4c-0bc7-451e-8620-27f43bbc8882"
            hint="Use quando a instância JÁ existe no provedor (ex.: criada no painel da Uazapi). Sem ele, a plataforma tenta criar a instância automaticamente."
            value={instanceToken}
            onChange={(event) => setInstanceToken(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={create.isPending}>
              Criar e gerar QR
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
