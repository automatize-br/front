// ============================================================================
// Erro de COTA no agendamento (400 PLAN_LIMIT_REACHED).
//
// A API devolve, além da mensagem, um `errors` estruturado:
//   { reason, dateLabel, dailyPerGroup, groups: [{ groupId, name, total, limit,
//     remaining }], userTotal: { total, limit, remaining } | null, hint }
//
// O parser é DEFENSIVO: payload antigo/nulo (ou de outra versão da API) não
// pode quebrar a tela — nesse caso a UI cai no `message` simples.
// ============================================================================

export interface QuotaGroupDetail {
  groupId: string
  name: string
  total: number
  limit: number
  remaining: number
}

export interface QuotaErrorDetails {
  reason: string | null
  dateLabel: string | null
  groups: QuotaGroupDetail[]
  userTotal: { total: number; limit: number; remaining: number } | null
  hint: string | null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

export function parseQuotaErrorDetails(value: unknown): QuotaErrorDetails | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>

  const groups = Array.isArray(data.groups)
    ? data.groups.flatMap((item): QuotaGroupDetail[] => {
        if (!item || typeof item !== 'object') return []
        const group = item as Record<string, unknown>
        const groupId = asText(group.groupId)
        const total = asNumber(group.total)
        const limit = asNumber(group.limit)
        if (!groupId || total === null || limit === null) return []
        return [
          {
            groupId,
            name: asText(group.name) ?? groupId,
            total,
            limit,
            remaining: asNumber(group.remaining) ?? Math.max(0, limit - total),
          },
        ]
      })
    : []

  const rawUserTotal =
    data.userTotal && typeof data.userTotal === 'object' ? (data.userTotal as Record<string, unknown>) : null
  const userTotal = (() => {
    if (!rawUserTotal) return null
    const total = asNumber(rawUserTotal.total)
    const limit = asNumber(rawUserTotal.limit)
    if (total === null || limit === null) return null
    return { total, limit, remaining: asNumber(rawUserTotal.remaining) ?? Math.max(0, limit - total) }
  })()

  if (groups.length === 0 && !userTotal) return null
  return {
    reason: asText(data.reason),
    dateLabel: asText(data.dateLabel),
    groups,
    userTotal,
    hint: asText(data.hint),
  }
}
