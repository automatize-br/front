import { PLAN_LABELS, planLabel } from '../../types/plan.ts'
import type { IPlan } from '../../types/plan.ts'
import type { UserLevel } from '../../types/user.ts'

// ============================================================================
// Opções de NÍVEL do painel Admin (Usuários).
//
// A fonte é o BANCO (`tb_plans`): um plano criado em Admin → Planos passa a
// aparecer aqui sozinho — inclusive os que NÃO são vendidos (ex.: "Free") e os
// inativos. Antes a lista era FIXA (`PLAN_LABELS`) e um plano novo simplesmente
// não podia ser atribuído a um usuário.
//
// Além dos planos: "Sem plano" (none), os internos (gift/admin) e o nível ATUAL
// do usuário (plano excluído/renomeado não pode "sumir" da tela).
// ============================================================================

/** Fallback quando a lista de planos ainda não carregou (ou a chamada falhou). */
const FALLBACK_LEVELS = Object.keys(PLAN_LABELS) as UserLevel[]

export function buildLevelOptions(
  plans: IPlan[] | undefined,
  current: UserLevel | null | undefined,
): { value: string; label: string }[] {
  const options = new Map<string, string>()
  options.set('none', PLAN_LABELS['none'] ?? 'Sem plano')

  if (plans && plans.length > 0) {
    for (const plan of [...plans].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
      if (!plan.nickname) continue
      options.set(plan.nickname, plan.name || planLabel(plan.nickname))
    }
    // Internos sempre disponíveis (mesmo sem linha ativa em tb_plans).
    for (const level of ['gift', 'admin']) {
      if (!options.has(level)) options.set(level, planLabel(level))
    }
  } else {
    for (const option of FALLBACK_LEVELS) options.set(option, planLabel(option))
  }

  const value = String(current ?? '').trim()
  if (value && !options.has(value)) options.set(value, planLabel(value))
  return [...options.entries()].map(([option, label]) => ({ value: option, label }))
}

/** Rótulo do nível usando o NOME do plano no banco (senão, o rótulo conhecido). */
export function makeLevelLabel(plans: IPlan[] | undefined): (level: string | null | undefined) => string {
  const byNickname = new Map((plans ?? []).map((plan) => [plan.nickname, plan.name]))
  return (level) => {
    const value = String(level ?? '').trim()
    if (!value) return '—'
    return byNickname.get(value) || planLabel(value)
  }
}
