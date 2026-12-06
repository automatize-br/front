import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CalendarDays, CreditCard, Gauge, Sparkles } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { planApi } from '../../../services/planApi.ts'
import { formatBRL, formatDate } from '../../../utils/format.ts'
import type { IPlanLimits } from '../../../types/user.ts'

// ============================================================================
// Card "Meu Plano" (perfil) — mostra TODOS os dados da assinatura do usuário:
// plano, valor, ciclo, situação, período, dias restantes, forma de pagamento,
// limites e recursos. Fonte: GET /subscription/me.
// ============================================================================

const STATUS_LABELS: Record<string, { label: string; variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral' }> =
  {
    active: { label: 'Ativo', variant: 'success' },
    trialing: { label: 'Experimental', variant: 'info' },
    canceled: { label: 'Cancelado', variant: 'danger' },
    past_due: { label: 'Atrasado', variant: 'warning' },
    unpaid: { label: 'Não pago', variant: 'danger' },
    incomplete: { label: 'Incompleto', variant: 'neutral' },
  }

const METHOD_LABELS: Record<string, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  threeDs: 'Cartão de crédito (3DS)',
}

const LIMIT_LABELS: Record<keyof IPlanLimits, string> = {
  segments: 'Segmentos',
  whatsappConnections: 'Conexões de WhatsApp',
  telegramConnections: 'Conexões de Telegram',
  automations: 'Automações',
  sendingGroups: 'Grupos de envio',
  monitoringGroups: 'Grupos monitorados',
  aiMessagesPerDay: 'Mensagens aprimoradas/dia',
  dailyPerGroup: 'Envios por grupo/dia',
  messagesPerHour: 'Envios por hora',
  dailyUserTotal: 'Envios/dia (total)',
  minSendGapMinutes: 'Intervalo mínimo (min)',
  groupsPerSend: 'Grupos por envio',
  mlCapturesPerDay: 'Capturas do Mercado Livre/dia',
}

export default function PlanSummaryCard() {
  const { data, isLoading } = useQuery({ queryKey: ['subscription'], queryFn: planApi.getMySubscription })

  if (isLoading || !data) {
    return <div className="h-48 animate-pulse rounded-lg bg-hover" />
  }

  const plan = data.subscription
  const status = STATUS_LABELS[plan.status ?? ''] ?? { label: plan.status ?? '—', variant: 'neutral' as const }
  const limits = plan.limits

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-info text-primary">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <div>
            <p className="flex items-center gap-2 text-lg font-bold text-ink">
              {plan.planName ?? 'Sem plano'}
              <Badge variant={status.variant}>{status.label}</Badge>
            </p>
            {plan.planDescription && <p className="mt-0.5 text-sm text-muted">{plan.planDescription}</p>}
          </div>
        </div>
        <Link to="/subscription">
          <Button variant="outline" size="md">
            Gerenciar plano
          </Button>
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-line p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <CreditCard className="size-3.5" aria-hidden /> Valor
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {plan.priceCents ? `${formatBRL(plan.priceCents)}/${plan.interval === 'year' ? 'ano' : 'mês'}` : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <CalendarDays className="size-3.5" aria-hidden /> Período atual
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {plan.currentPeriodEnd ? `até ${formatDate(plan.currentPeriodEnd)}` : '—'}
          </p>
          {plan.daysRemaining !== null && (
            <p className="text-xs text-muted">{plan.daysRemaining} dia(s) restante(s)</p>
          )}
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <CreditCard className="size-3.5" aria-hidden /> Forma de pagamento
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {plan.paymentMethod ? (METHOD_LABELS[plan.paymentMethod] ?? plan.paymentMethod) : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Gauge className="size-3.5" aria-hidden /> Renovação
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {plan.cancelAtPeriodEnd ? 'Cancelada (não renova)' : 'Automática'}
          </p>
          {plan.canceledAt && <p className="text-xs text-muted">Cancelada em {formatDate(plan.canceledAt)}</p>}
        </div>
      </div>

      {limits && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-muted">Limites do plano</p>
          <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm text-ink sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(LIMIT_LABELS) as Array<keyof IPlanLimits>).map((key) => (
              <li key={key} className="flex items-center justify-between gap-2 border-b border-line/60 py-1">
                <span className="text-muted">{LIMIT_LABELS[key]}</span>
                <span className="font-semibold">
                  {(key === 'whatsappConnections' ? (data.effectiveWhatsappConnections ?? limits[key] ?? 0) : limits[key] ?? 0) >= 9999
                    ? 'Ilimitado'
                    : key === 'whatsappConnections'
                      ? (data.effectiveWhatsappConnections ?? limits[key] ?? 0)
                      : limits[key] ?? 0}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan.planFeatures.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold text-muted">Recursos</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {plan.planFeatures.map((feature) => (
              <li key={feature} className="rounded-full bg-hover px-2.5 py-1 text-xs text-ink">
                {feature}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
