import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Lock } from 'lucide-react'
import Card from './ui/Card.tsx'
import { planApi } from '../services/planApi.ts'

// ============================================================================
// PlanFeatureGate — bloqueia páginas de recursos NÃO incluídos no plano.
// Regra de produto: campo AUSENTE no plano = incluído; só `false` bloqueia
// (planos existentes nunca são bloqueados).
// ============================================================================

interface PlanFeatureGateProps {
  feature: 'polls' | 'memberAnalytics' | 'metrics'
  title: string
  children: ReactNode
}

export default function PlanFeatureGate({ feature, title, children }: PlanFeatureGateProps) {
  const { data } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const blocked = data?.features ? data.features[feature] === false : false
  if (!blocked) return <>{children}</>

  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <Lock className="mx-auto size-9 text-muted" aria-hidden />
      <h1 className="mt-4 text-lg font-semibold text-ink">{title} não está incluído no seu plano</h1>
      <p className="mt-2 text-sm text-muted">
        Esse recurso está disponível nos planos superiores. Faça upgrade para liberar {title.toLowerCase()} e manter suas
        ofertas ainda mais completas.
      </p>
      <a
        href="/planos"
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
      >
        Ver planos
        <ArrowRight className="size-4" aria-hidden />
      </a>
    </Card>
  )
}
