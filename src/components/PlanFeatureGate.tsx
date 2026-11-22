import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Lock } from 'lucide-react'
import Card from './ui/Card.tsx'
import { planApi } from '../services/planApi.ts'

// ============================================================================
// PlanFeatureGate — bloqueia páginas de recursos NÃO incluídos no plano.
// Regra de produto: campo AUSENTE no plano = incluído; só `false` bloqueia
// (planos existentes nunca são bloqueados).
//
// Quando um recurso falta, o cliente precisa ver a TELA DE UPGRADE — não uma
// "Página não encontrada" (bug relatado em 22/11/2026: o CTA apontava para
// /planos, rota que não existia).
// ============================================================================

export type PlanFeature = 'polls' | 'memberAnalytics' | 'metrics' | 'copyOffer'

interface PlanFeatureGateProps {
  feature: PlanFeature
  title: string
  /** Texto curto explicando o que o recurso faz (mostrado no card de upgrade). */
  description?: string
  children: ReactNode
}

export default function PlanFeatureGate({ feature, title, description, children }: PlanFeatureGateProps) {
  const { data } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  // Sem dados ainda (carregando): não piscar o bloqueio.
  if (!data) return <>{children}</>
  const blocked = data.features ? data.features[feature] === false : false
  if (!blocked) return <>{children}</>

  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-info text-primary">
        <Lock className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-ink">{title} não está incluído no seu plano</h1>
      <p className="mt-2 text-sm text-muted">
        {description ??
          `Esse recurso está disponível nos planos superiores. Faça upgrade para liberar ${title.toLowerCase()}.`}
      </p>
      <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <Link
          to="/planos"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          Ver planos e fazer upgrade
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link
          to="/subscription"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-hover"
        >
          Minha assinatura
        </Link>
      </div>
    </Card>
  )
}
