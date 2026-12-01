import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { planApi } from '../../../services/planApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { planLabel } from '../../../types/plan.ts'
import PlanCard, { groupPlansByInterval } from '../components/PlanCard.tsx'

// ============================================================================
// Planos e upgrade (/planos) — destino de TODOS os CTAs de recurso bloqueado
// (menu com cadeado, PlanFeatureGate, plataformas fora do plano).
//
// Antes desta tela o CTA apontava para /planos e caía em "Página não
// encontrada" (bug relatado pelo suporte em 22/11/2026).
//
// Fonte dos planos: GET /plans (banco). Nada de preço/limite hardcoded aqui.
// ============================================================================

export default function UpgradePage() {
  const user = useAuthenticationStore((state) => state.user)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['plans', 'catalog'],
    queryFn: planApi.getPlans,
    staleTime: 60_000,
  })

  const planGroups = groupPlansByInterval(data ?? [])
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
      ) : planGroups.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Nenhum plano disponível"
          description="Fale com o suporte para liberar o acesso."
        />
      ) : (
        <div className="space-y-6">
          {planGroups.map((group) => (
            <section key={group.interval} aria-labelledby={`plans-${group.interval}-title`}>
              <h2
                id={`plans-${group.interval}-title`}
                className="text-sm font-semibold uppercase tracking-wide text-muted"
              >
                {group.label}
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {group.plans.map((plan) => (
                  <PlanCard key={plan.planId} plan={plan} current={plan.nickname === currentLevel} />
                ))}
              </div>
            </section>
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
