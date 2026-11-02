// Regra ÚNICA do aviso de limite de disparos (usada pelo banner e pelos testes).
// `dailyUserTotal` 0/ausente = sem teto → nunca "atingido".

export interface SendUsage {
  dailyUserTotal: number
  remaining: number | null
}

export function isSendLimitReached(usage: SendUsage | null | undefined): boolean {
  if (!usage) return false
  if (!usage.dailyUserTotal || usage.dailyUserTotal <= 0) return false
  return usage.remaining !== null && usage.remaining <= 0
}
