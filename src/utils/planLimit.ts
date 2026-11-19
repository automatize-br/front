/**
 * Limites de plano no FRONT.
 *
 * O backend representa "sem limite" com um teto interno alto (9999 — ver
 * `UNLIMITED` em `API/src/constants/planLimits.ts`). Aqui só formatamos para o
 * usuário: nunca exibir "9999", e sim "ilimitado".
 *
 * Regra de produto (19/11/2026): `monitoringGroups: 0` vira "sem limite" no
 * backend (plano não configurado não bloqueia). O admin nunca é limitado.
 */
export const PLAN_UNLIMITED = 9999

export function isUnlimitedLimit(value: number | null | undefined): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= PLAN_UNLIMITED
}

/** "5" · "ilimitado" · "…" quando ainda não carregou. */
export function formatPlanLimit(value: number | null | undefined): string {
  if (value === null || value === undefined) return '…'
  return isUnlimitedLimit(value) ? 'ilimitado' : String(value)
}
