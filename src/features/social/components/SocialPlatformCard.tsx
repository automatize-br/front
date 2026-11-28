import { useNavigate } from 'react-router-dom'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import type { SocialAccount, SocialPlatform, SocialPlatformStatus } from '../../../types/social.ts'
import { SOCIAL_PLATFORM_META } from '../socialPlatformMeta.ts'

interface SocialPlatformCardProps {
  status: SocialPlatformStatus
  accounts: SocialAccount[]
  connecting: boolean
  disconnectingId: string | null
  /** Enforcement desligado (dev/staging) libera conectar sem entitlement. */
  entitlementEnforcement: boolean
  onConnect: (platform: SocialPlatform) => void
  onDisconnect: (socialAccountId: string) => void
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

export default function SocialPlatformCard({
  status,
  accounts,
  connecting,
  disconnectingId,
  entitlementEnforcement,
  onConnect,
  onDisconnect,
}: SocialPlatformCardProps) {
  const navigate = useNavigate()
  const meta = SOCIAL_PLATFORM_META[status.platform]
  const Icon = meta.icon
  // Sem enforcement (dev/staging) o acesso é aberto: não faz sentido bloquear
  // o botão de conectar por falta de entitlement.
  const entitled =
    !entitlementEnforcement ||
    status.entitlementStatus === 'ACTIVE' ||
    status.entitlementStatus === 'TRIAL'

  return (
    <Card className="flex flex-col p-5" data-testid={`social-card-${status.platform}`}>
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

      <div className="mt-4 flex-1 space-y-2">
        {accounts.length === 0 ? (
          <p className="text-xs text-muted">Nenhuma conta conectada.</p>
        ) : (
          accounts.map((account) => (
            <div
              key={account.socialAccountId}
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
                loading={disconnectingId === account.socialAccountId}
                onClick={() => onDisconnect(account.socialAccountId)}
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
            disabled={!status.providerConfigured}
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
