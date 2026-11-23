import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { planApi } from '../../../services/planApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { formatBRL } from '../../../utils/format.ts'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'
import { planLabel } from '../../../types/plan.ts'
import type { IPlan } from '../../../types/plan.ts'

// ============================================================================
// Planos e upgrade (/planos) — destino de TODOS os CTAs de recurso bloqueado
// (menu com cadeado, PlanFeatureGate, plataformas fora do plano).
//
// Antes desta tela o CTA apontava para /planos e caía em "Página não
// encontrada" (bug relatado pelo suporte em 22/11/2026).
//
// Fonte dos planos: GET /plans (banco). Nada de preço/limite hardcoded aqui.
// ============================================================================

function intervalLabel(plan: IPlan): string {
  return plan.interval === 'year' ? '/ano' : '/mês'
}

function PlanCard({ plan, current }: { plan: IPlan; current: boolean }) {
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

export default function UpgradePage() {
  const user = useAuthenticationStore((state) => state.user)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['plans', 'catalog'],
    queryFn: planApi.getPlans,
    staleTime: 60_000,
  })

  const plans = [...(data ?? [])].sort((a, b) => {
    if (a.highlight !== b.highlight) return a.highlight ? -1 : 1
    if (a.order !== b.order) return a.order - b.order
    return a.priceCents - b.priceCents
  })
  const currentLevel = user?.level ?? null

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <Sparkles className="size-5 text-primary" aria-hidden />
            Planos e upgrade
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Seu plano atual é <strong className="text-ink">{planLabel(currentLevel)}</strong>. Escolha um plano
            superior para liberar o recurso bloqueado. A liberação é automática após a confirmação do pagamento.
          </p>
        </div>
        <Link to="/dashboard">
          <Button variant="ghost">
            <ArrowLeft className="size-4" aria-hidden />
            Voltar ao dashboard
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-80" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-6">
          <p className="text-sm text-danger">Não foi possível carregar os planos.</p>
          <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </Card>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Nenhum plano disponível"
          description="Fale com o suporte para liberar o acesso."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard key={plan.planId} plan={plan} current={plan.nickname === currentLevel} />
          ))}
        </div>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-bold text-ink">Não encontrou o que precisa?</h2>
        <p className="mt-1 text-sm text-muted">
          Fale com o suporte e podemos liberar um plano sob medida ou ajustar a sua assinatura.
        </p>
        <a
          href="https://wa.me/5571984631170"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block"
        >
          <Button variant="success">Falar no WhatsApp</Button>
        </a>
      </Card>
    </div>
  )
}
