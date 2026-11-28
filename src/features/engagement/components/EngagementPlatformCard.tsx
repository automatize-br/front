import { useNavigate } from 'react-router-dom'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import type {
  EngagementAccount,
  EngagementPlatform,
  EngagementPlatformStatus,
} from '../../../types/engagement.ts'
import { ENGAGEMENT_PLATFORM_META } from '../engagementPlatformMeta.ts'

interface EngagementPlatformCardProps {
  status: EngagementPlatformStatus
  accounts: EngagementAccount[]
  connecting: boolean
  disconnectingId: string | null
  /** Enforcement desligado (dev/staging) libera conectar sem entitlement. */
  entitlementEnforcement: boolean
  onConnect: (platform: EngagementPlatform) => void
  onDisconnect: (engagementAccountId: string) => void
}

function entitlementBadge(status: string) {
  switch (status) {
    case 'ACTIVE':
      return <Badge variant="success">Ativo</Badge>
    case 'TRIAL':
      return <Badge variant="info">Trial</Badge>
    case 'PENDING':
      return <Badge variant="warning">Aguardando ativação</Badge>
    case 'EXPIRED':
      return <Badge variant="danger">Expirado</Badge>
    case 'REVOKED':
      return <Badge variant="danger">Revogado</Badge>
    case 'SUSPENDED':
      return <Badge variant="warning">Suspenso</Badge>
    default:
      return <Badge variant="neutral">Não contratado</Badge>
  }
}

function accountBadge(status: string) {
  if (status === 'CONNECTED') return <Badge variant="success">Conectada</Badge>
  if (status === 'EXPIRED') return <Badge variant="warning">Expirada</Badge>
  if (status === 'ERROR') return <Badge variant="danger">Erro</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

function capabilitiesLabel(status: EngagementPlatformStatus): string {
  const parts: string[] = []
  if (status.capabilities.publicReply) parts.push('resposta pública')
  if (status.capabilities.privateReply) parts.push('DM')
  if (parts.length === 0) return 'Sem canal disponível ainda'
  return `Canais: ${parts.join(' + ')}`
}

export default function EngagementPlatformCard({
  status,
  accounts,
  connecting,
  disconnectingId,
  entitlementEnforcement,
  onConnect,
  onDisconnect,
}: EngagementPlatformCardProps) {
  const navigate = useNavigate()
  const meta = ENGAGEMENT_PLATFORM_META[status.platform]
  const Icon = meta.icon
  const entitled =
    !entitlementEnforcement ||
    status.entitlementStatus === 'ACTIVE' ||
    status.entitlementStatus === 'TRIAL'
  const hasChannel = status.capabilities.publicReply || status.capabilities.privateReply

  return (
    <Card className="flex flex-col p-5" data-testid={`engagement-card-${status.platform}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${meta.iconClass}`}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-ink">{meta.label}</h2>
            <p className="mt-1 text-xs text-muted">{meta.description}</p>
          </div>
        </div>
        <div className="shrink-0">{entitlementBadge(status.entitlementStatus)}</div>
      </div>

      <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-muted">
        {capabilitiesLabel(status)}
      </p>

      <div className="mt-4 flex-1 space-y-2">
        {accounts.length === 0 ? (
          <p className="text-xs text-muted">Nenhuma conta conectada.</p>
        ) : (
          accounts.map((account) => (
            <div
              key={account.engagementAccountId}
              className="flex items-center justify-between gap-2 rounded-lg bg-hover/60 px-2.5 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-medium text-ink">
                    {account.displayName || account.username || 'Conta conectada'}
                  </p>
                  {accountBadge(account.status)}
                </div>
                <p className="truncate text-xs text-muted">
                  {account.username ? `@${account.username}` : account.externalAccountId}
                </p>
              </div>
              <Button
                variant="ghost"
                className="shrink-0 text-xs"
                loading={disconnectingId === account.engagementAccountId}
                onClick={() => onDisconnect(account.engagementAccountId)}
              >
                Desconectar
              </Button>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {entitled ? (
          <Button
            onClick={() => onConnect(status.platform)}
            loading={connecting}
            disabled={!status.providerConfigured || !hasChannel}
          >
            Conectar conta
          </Button>
        ) : (
          <Button variant="outline" onClick={() => navigate('/planos')}>
            Contratar add-on
          </Button>
        )}

        {!status.providerConfigured && (
          <span className="text-xs font-medium text-warning">Em configuração</span>
        )}
      </div>
    </Card>
  )
}
