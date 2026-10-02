import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { BarChart3, MessageSquare, Radio, Sparkles, Users, Wifi } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { metricsApi } from '../../../services/metricsApi.ts'
import OnboardingChecklist from '../../onboarding/components/OnboardingChecklist.tsx'
import { PLAN_LABELS } from '../../../types/plan.ts'

// Placeholder da Fase 0 — prova o ciclo de auth completo (sessão + queries
// autenticadas). O dashboard operacional real (KPIs/gráficos) vem na Fase 5.
export default function DashboardPage() {
  const storedUser = useAuthenticationStore((state) => state.user)

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: authenticationApi.me,
  })
  const { data: plan } = useQuery({
    queryKey: ['plan-limits'],
    queryFn: planApi.getLimits,
  })
  const { data: metrics } = useQuery({
    queryKey: ['metrics-overview'],
    queryFn: metricsApi.getOverview,
  })

  const user = me ?? storedUser

  const limitCards = plan
    ? [
        { label: 'Segmentos', value: plan.limits.segments },
        { label: 'Conexões WhatsApp', value: plan.effectiveWhatsappConnections ?? plan.limits.whatsappConnections },
        { label: 'Grupos de Envio', value: plan.limits.sendingGroups },
        { label: 'Grupos de Monitoramento', value: plan.limits.monitoringGroups },
        { label: 'Mensagens aprimoradas / dia', value: plan.limits.aiMessagesPerDay },
      ]
    : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          Olá, {user?.name ?? '...'} 👋
        </h1>
        <p className="mt-1 text-sm text-muted">
          Sua conta está ativa ({user?.email}). Boas descobertas na Vupia!
        </p>
      </div>

      <OnboardingChecklist />

      {metrics && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Visão geral</h2>
            <Link to="/metrics" className="text-sm font-semibold text-primary hover:underline">
              Ver métricas
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { icon: Wifi, label: 'Números de WhatsApp', value: `${metrics.whatsapp.connected}/${metrics.whatsapp.limit}` },
              { icon: Users, label: 'Grupos de envio', value: `${metrics.groups.sendingActive}/${metrics.groups.sendingLimit}` },
              { icon: Radio, label: 'Monitorados', value: `${metrics.groups.monitoredActive}/${metrics.groups.monitoredLimit}` },
              { icon: MessageSquare, label: 'Mensagens', value: String(metrics.messages.total) },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <item.icon className="size-5 text-primary" aria-hidden />
                <p className="mt-2 text-xl font-bold text-ink">{item.value}</p>
                <p className="mt-0.5 text-xs font-medium text-muted">{item.label}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Card className="flex items-start gap-4 border border-primary/20 bg-info p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-sm font-bold text-ink">Próximos passos</h2>
          <p className="mt-1 text-sm text-muted">
            Plataforma, conversão de links, produtos e conexão WhatsApp chegam
            nas próximas fases (veja <code className="rounded bg-surface px-1.5 py-0.5 text-xs">docs/PLANO_IMPLEMENTACAO.md</code>).
            Os itens bloqueados na sidebar indicam o que está por vir.
          </p>
        </div>
      </Card>

      {plan && (
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
            Limites do {PLAN_LABELS[plan.level as keyof typeof PLAN_LABELS] ?? plan.level}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {limitCards.map((card) => (
              <Card key={card.label} className="p-4">
                <p className="text-2xl font-bold text-primary">{card.value}</p>
                <p className="mt-1 text-xs font-medium text-muted">{card.label}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Card className="flex flex-col items-center gap-3 p-10 text-center">
        <BarChart3 className="size-8 text-muted" aria-hidden />
        <p className="text-sm font-medium text-muted">
          Relatórios detalhados (comissões, cliques e conversões) chegam nas próximas fases.
        </p>
        <Link to="/metrics" className="text-sm font-semibold text-primary hover:underline">
          Ver métricas da operação
        </Link>
      </Card>
    </div>
  )
}
