import { useState } from 'react'
import Card from '../../../components/ui/Card.tsx'
import { formatSigned } from '../memberAnalysisData.ts'
import type { IMemberAnalyticsGroup } from '../../../types/memberAnalytics.ts'

function participantsLabel(participants: number | null): string {
  if (participants === null) return 'Sem dados de participantes'
  return `${participants.toLocaleString('pt-BR')} ${participants === 1 ? 'participante' : 'participantes'}`
}

function netTone(net: number): string {
  if (net > 0) return 'text-success'
  if (net < 0) return 'text-danger'
  return 'text-muted'
}

export default function GrowingGroupsCard({ groups }: { groups: IMemberAnalyticsGroup[] }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? groups : groups.slice(0, 8)

  return (
    <Card className="flex h-full flex-col p-5">
      <h3 className="text-sm font-semibold text-ink">Grupos que mais cresceram</h3>
      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nenhum grupo com dados no período.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {visible.map((group) => (
            <li key={group.groupId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{group.name}</p>
                <p className="text-xs text-muted">{participantsLabel(group.participants)}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-sm font-semibold tabular-nums ${netTone(group.net)}`}>
                  {formatSigned(group.net)}
                </p>
                <p className="text-[11px] tabular-nums text-muted">
                  +{group.joins} / -{group.leaves}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!expanded && groups.length > 8 ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 self-start text-xs font-semibold text-primary hover:underline"
        >
          Ver todos
        </button>
      ) : null}
    </Card>
  )
}
