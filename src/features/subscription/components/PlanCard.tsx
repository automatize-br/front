import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { formatBRL } from '../../../utils/format.ts'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'
import { planLabel } from '../../../types/plan.ts'
import type { IPlan, PlanInterval } from '../../../types/plan.ts'

function intervalLabel(plan: IPlan): string {
  return plan.interval === 'year' ? '/ano' : '/mês'
}

// eslint-disable-next-line react-refresh/only-export-components
export function sortPlans(plans: IPlan[]): IPlan[] {
  return [...plans].sort((a, b) => {
    if (a.interval !== b.interval) return a.interval === 'month' ? -1 : 1
    if (a.priceCents !== b.priceCents) return a.priceCents - b.priceCents
    return a.order - b.order
  })
}

// eslint-disable-next-line react-refresh/only-export-components
export function groupPlansByInterval(
  plans: IPlan[],
): { interval: PlanInterval; label: string; plans: IPlan[] }[] {
  return (['month', 'year'] as const)
    .map((interval) => ({
      interval,
      label: interval === 'month' ? 'Planos mensais' : 'Planos anuais',
      plans: sortPlans(plans.filter((plan) => plan.interval === interval)),
    }))
    .filter((group) => group.plans.length > 0)
}

export default function PlanCard({ plan, current }: { plan: IPlan; current: boolean }) {
  const checkoutUrl = safeExternalUrl(plan.checkoutUrl)
  const gapMinutes = plan.limits.minSendGapMinutes ?? 0
  const features = plan.features.filter((feature) => feature.trim().length > 0)

  return (
    <Card
      className={`relative flex h-full flex-col p-6 ${
        plan.highlight ? 'ring-2 ring-primary' : ''
      } ${current ? 'border border-success/50' : ''}`}
    >
      {plan.highlight ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
          Mais escolhido
        </span>
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">{plan.name}</h2>
          <p className="mt-0.5 text-xs text-muted">{planLabel(plan.nickname)}</p>
        </div>
        {current ? <Badge variant="success">Seu plano</Badge> : null}
      </div>

      <p className="mt-4 flex items-baseline gap-1">
        <span className="text-2xl font-extrabold text-ink">{formatBRL(plan.priceCents)}</span>
        <span className="text-xs text-muted">{intervalLabel(plan)}</span>
      </p>

      {plan.description ? <p className="mt-2 text-xs text-muted">{plan.description}</p> : null}

      {/* Diferencial que mais converte (23/11/2026): frequência do disparo. */}
      {gapMinutes > 0 ? (
        <p className="mt-3 rounded-lg bg-info px-3 py-2 text-xs font-semibold text-primary">
          Disparo automático a cada {gapMinutes} min por grupo
        </p>
      ) : null}

      {features.length > 0 ? (
        <ul className="mt-4 flex-1 space-y-2">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm text-ink">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <span className="min-w-0">{feature}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex-1" />
      )}

      <div className="mt-5">
        {current ? (
          <Link to="/subscription">
            <Button variant="outline" fullWidth>
              Gerenciar assinatura
            </Button>
          </Link>
        ) : checkoutUrl ? (
          <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="block">
            <Button fullWidth>
              {plan.isSubscription ? 'Assinar' : 'Fazer upgrade'}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </a>
        ) : (
          <Button variant="outline" fullWidth disabled title="Checkout não configurado para este plano">
            Indisponível no momento
          </Button>
        )}
      </div>
    </Card>
  )
}
