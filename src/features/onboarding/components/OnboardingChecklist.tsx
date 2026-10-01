import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Check, Circle, Sparkles } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import { metricsApi } from '../../../services/metricsApi.ts'
import { automationApi } from '../../../services/automationApi.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { productApi } from '../../../services/productApi.ts'

// ============================================================================
// Onboarding (DERIVADO) — progresso calculado das APIs existentes (sem endpoint
// próprio). Checklist de 5 passos exibido no Dashboard.
// ============================================================================

interface Step {
  label: string
  done: boolean
  to: string
}

export default function OnboardingChecklist() {
  const { data: metrics } = useQuery({ queryKey: ['metrics-overview'], queryFn: metricsApi.getOverview })
  const { data: automations } = useQuery({ queryKey: ['automations'], queryFn: automationApi.listRules })
  const { data: platforms } = useQuery({ queryKey: ['platforms'], queryFn: marketplaceApi.listAccounts })
  const { data: products } = useQuery({ queryKey: ['products', 'count'], queryFn: () => productApi.getAll({ page: 1 }) })

  const steps: Step[] = [
    { label: 'Conectar um número de WhatsApp', done: (metrics?.whatsapp.connected ?? 0) > 0, to: '/whatsapp' },
    { label: 'Selecionar grupos', done: (metrics?.groups.totalGroups ?? 0) > 0, to: '/sending-groups' },
    { label: 'Integrar uma plataforma', done: (platforms?.length ?? 0) > 0, to: '/settings/platforms' },
    { label: 'Explorar ofertas', done: (products?.total ?? 0) > 0, to: '/products' },
    { label: 'Criar uma automação', done: (automations?.length ?? 0) > 0, to: '/automations' },
  ]
  const completed = steps.filter((step) => step.done).length
  if (completed === steps.length) return null

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles className="size-4 text-primary" aria-hidden />
          Configure sua conta
        </h2>
        <span className="text-xs font-semibold text-muted">
          {completed}/{steps.length}
        </span>
      </div>
      <ul className="space-y-1.5">
        {steps.map((step) => (
          <li key={step.label}>
            <Link to={step.to} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-hover">
              {step.done ? (
                <Check className="size-4 shrink-0 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0 text-line-strong" aria-hidden />
              )}
              <span className={step.done ? 'text-muted line-through' : 'text-ink'}>{step.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
