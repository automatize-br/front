import { useQuery } from '@tanstack/react-query'
import Card from '../../../components/ui/Card.tsx'
import { planApi } from '../../../services/planApi.ts'
import UsageMeter from './UsageMeter.tsx'

// ============================================================================
// PlanLimitsPanel — regras/limites EFETIVOS do plano (fonte única: /plan-limits).
// Nada de número hardcoded: rótulos/unidades vêm de `rules[]`.
// ============================================================================

function formatLimit(limit: number, key: string): string {
  if (limit <= 0) return key === 'groupsPerSend' ? 'Todos os ativos' : 'Sem teto'
  return String(limit)
}

export default function PlanLimitsPanel() {
  const { data, isLoading } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })

  if (isLoading || !data) return null

  const usage = data.usage
  const rules = data.rules ?? []

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Regras de envio</h2>
        <p className="text-xs text-muted">
          Limites aplicados hoje ao seu plano. O teto diário renova à meia-noite (horário de Brasília).
        </p>
      </div>

      {usage && (
        <UsageMeter
          label="Envios hoje (todas as origens)"
          used={usage.sendsToday}
          limit={usage.dailyUserTotal}
          unlimitedLabel="Sem teto"
        />
      )}

      <ul className="divide-y divide-line/60 text-sm">
        {rules.map((rule) => (
          <li key={rule.key} className="flex items-center justify-between gap-3 py-1.5">
            <span className="text-muted">{rule.label}</span>
            <span className="font-semibold text-ink">
              {formatLimit(rule.limit, rule.key)}
              {rule.key === 'minSendGapMinutes' && rule.limit > 0 ? ' min' : ''}
            </span>
          </li>
        ))}
      </ul>

      {usage && Object.values(usage.bySource).some((count) => count > 0) && (
        <p className="text-xs text-muted">
          Por origem hoje:{' '}
          {Object.entries(usage.bySource)
            .filter(([, count]) => count > 0)
            .map(([source, count]) => `${source}: ${count}`)
            .join(' · ')}
        </p>
      )}
    </Card>
  )
}
