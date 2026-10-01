import { useQuery } from '@tanstack/react-query'
import { BarChart3, MessageSquare, Radio, Users, Wifi } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { metricsApi } from '../../../services/metricsApi.ts'

// ============================================================================
// Métricas — KPIs reais (WhatsApp, grupos, mensagens) agregados pela API.
// ============================================================================

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Wifi
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-lg bg-info text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        {hint && <Badge variant="neutral">{hint}</Badge>}
      </div>
      <p className="mt-4 text-2xl font-bold text-ink">{value}</p>
      <p className="mt-0.5 text-sm text-muted">{label}</p>
    </Card>
  )
}

export default function MetricsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['metrics-overview'],
    queryFn: metricsApi.getOverview,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <BarChart3 className="size-6 text-primary" aria-hidden />
          Métricas
        </h1>
        <p className="mt-1 text-sm text-muted">Visão geral da sua operação.</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : isError || !data ? (
        <EmptyState
          icon={BarChart3}
          title="Não foi possível carregar as métricas"
          description="Houve um erro ao buscar os dados. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={Wifi}
            label="Números de WhatsApp"
            value={String(data.whatsapp.connected)}
            hint={`de ${data.whatsapp.limit}`}
          />
          <KpiCard
            icon={Users}
            label="Grupos de envio"
            value={String(data.groups.sendingActive)}
            hint={`de ${data.groups.sendingLimit}`}
          />
          <KpiCard
            icon={Radio}
            label="Grupos monitorados"
            value={String(data.groups.monitoredActive)}
            hint={`de ${data.groups.monitoredLimit}`}
          />
          <KpiCard icon={MessageSquare} label="Mensagens" value={String(data.messages.total)} />
        </div>
      )}
    </div>
  )
}
