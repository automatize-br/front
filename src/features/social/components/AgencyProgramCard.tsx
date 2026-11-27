import { useEffect, useState } from 'react'
import { AtSign, CheckCircle2, Clock, Handshake, XCircle } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { formatBRL, formatPercent } from '../../../utils/format.ts'
import type {
  SocialAgencyLink,
  SocialAgencyOverview,
  SocialAgencyPlatform,
} from '../../../types/social.ts'

interface AgencyProgramCardProps {
  overview: SocialAgencyOverview
  requesting: boolean
  onRequest: (platform: SocialAgencyPlatform, handle: string) => void
}

function linkStatusBadge(status: string) {
  switch (status) {
    case 'ACTIVE':
      return <Badge variant="success">Vinculada</Badge>
    case 'PENDING':
      return <Badge variant="warning">Aguardando aprovação</Badge>
    case 'REJECTED':
      return <Badge variant="danger">Recusada</Badge>
    case 'REVOKED':
      return <Badge variant="danger">Revogada</Badge>
    case 'SUSPENDED':
      return <Badge variant="warning">Suspensa</Badge>
    default:
      return <Badge variant="neutral">Não vinculada</Badge>
  }
}

function existingLinkFor(
  overview: SocialAgencyOverview,
  platform: SocialAgencyPlatform,
): SocialAgencyLink | undefined {
  return overview.links.find((link) => link.platform === platform)
}

export default function AgencyProgramCard({
  overview,
  requesting,
  onRequest,
}: AgencyProgramCardProps) {
  const enabledPlatforms = overview.platforms.filter((platform) => platform.enabled)
  const [selected, setSelected] = useState<SocialAgencyPlatform>(
    enabledPlatforms[0]?.platform ?? 'tiktok',
  )
  const [handle, setHandle] = useState('')
  const [accepted, setAccepted] = useState(false)

  const existing = existingLinkFor(overview, selected)

  useEffect(() => {
    setHandle(existing ? `@${existing.handle}` : '')
    setAccepted(false)
  }, [selected, existing?.agencyLinkId, existing?.handle])

  if (!overview.enabled || enabledPlatforms.length === 0) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Handshake className="size-5 text-primary" aria-hidden />
          <h2 className="text-sm font-bold text-ink">Programa de Agência</h2>
          <Badge variant="warning">Indisponível</Badge>
        </div>
        <p className="mt-2 text-xs text-muted">
          O programa de vínculo de contas ainda não está disponível para sua conta.
        </p>
      </Card>
    )
  }

  const selectedMeta = overview.platforms.find((platform) => platform.platform === selected)
  const alreadyActive = existing?.status === 'ACTIVE'
  const awaitingApproval = existing?.status === 'PENDING'
  const canRequest =
    !alreadyActive &&
    !awaitingApproval &&
    selectedMeta?.enabled === true &&
    handle.trim().replace(/^@+/, '').length >= 2 &&
    accepted &&
    !requesting

  return (
    <Card className="p-5" data-testid="agency-program-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Handshake className="size-5" aria-hidden />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-ink">Programa de Agência</h2>
              <Badge variant="info">{formatPercent(overview.feePercent)}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted">
              Vincule sua conta e receba ofertas. A agência fica com{' '}
              <strong>{formatPercent(overview.feePercent)}</strong> das comissões geradas pela
              conta vinculada.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {enabledPlatforms.map((platform) => {
          const isSelected = platform.platform === selected
          return (
            <button
              key={platform.platform}
              type="button"
              onClick={() => setSelected(platform.platform)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? 'border-primary bg-primary text-white'
                  : 'border-line-strong bg-surface text-ink hover:bg-hover'
              }`}
            >
              {platform.label}
            </button>
          )
        })}
      </div>

      {existing && (
        <div className="mt-4 rounded-lg border border-line-strong bg-hover/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {alreadyActive ? (
                <CheckCircle2 className="size-4 text-success" aria-hidden />
              ) : awaitingApproval ? (
                <Clock className="size-4 text-warning" aria-hidden />
              ) : (
                <XCircle className="size-4 text-danger" aria-hidden />
              )}
              <span className="text-sm font-medium text-ink">@{existing.handle}</span>
              {linkStatusBadge(existing.status)}
            </div>
            <span className="text-xs text-muted">
              Fee {formatPercent(existing.feePercent)} · contrato {existing.contractVersion}
            </span>
          </div>
          {existing.rejectedReason && (
            <p className="mt-1 text-xs text-danger">{existing.rejectedReason}</p>
          )}
          {alreadyActive && (
            <p className="mt-1 text-xs text-muted">
              Conta vinculada. As comissões geradas por ela entram no ledger da agência.
            </p>
          )}
          {awaitingApproval && (
            <p className="mt-1 text-xs text-muted">
              Recebemos seu pedido. A aprovação é manual e você será avisado quando o vínculo
              estiver ativo.
            </p>
          )}
        </div>
      )}

      {!alreadyActive && !awaitingApproval && (
        <div className="mt-4 space-y-3">
          <InputField
            label={`Seu @ no ${selectedMeta?.label ?? 'TikTok'}`}
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            placeholder="@seuuser"
            hint="O mesmo @ do seu perfil, sem espaços. Você também pode colar o link do perfil."
            icon={<AtSign className="size-4" aria-hidden />}
            data-testid="agency-handle"
          />

          <div className="rounded-lg bg-hover/40 p-3 text-xs text-muted">
            Fee da agência: <strong className="text-ink">{formatPercent(overview.feePercent)}</strong>{' '}
            sobre as comissões geradas pela conta vinculada. O percentual fica congelado neste
            contrato.
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5 size-4 accent-[var(--color-primary)]"
              data-testid="agency-accept"
            />
            <span>
              Aceito o contrato de vínculo com a agência, com fee de{' '}
              {formatPercent(overview.feePercent)}, conforme os{' '}
              <a
                href={overview.termsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline"
              >
                Termos
              </a>{' '}
              e a Política de Privacidade.
            </span>
          </label>

          <Button
            onClick={() => onRequest(selected, handle)}
            loading={requesting}
            disabled={!canRequest}
          >
            Solicitar vínculo
          </Button>
        </div>
      )}

      {overview.earnings.total.count > 0 && (
        <div className="mt-4 grid gap-2 border-t border-line pt-3 text-xs sm:grid-cols-3">
          <div>
            <p className="text-muted">Comissões geradas</p>
            <p className="font-bold text-ink">
              {formatBRL(overview.earnings.total.grossCommissionCents)}
            </p>
          </div>
          <div>
            <p className="text-muted">Fee da agência</p>
            <p className="font-bold text-ink">
              {formatBRL(overview.earnings.total.agencyFeeCents)}
            </p>
          </div>
          <div>
            <p className="text-muted">Seu líquido</p>
            <p className="font-bold text-success">
              {formatBRL(overview.earnings.total.creatorNetCents)}
            </p>
          </div>
        </div>
      )}
    </Card>
  )
}
