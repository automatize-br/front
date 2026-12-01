import { PRODUCT_CATEGORY_LABELS, MARKETPLACE_LABELS } from '../../types/marketplace.ts'
import type { CategoryTreeNode } from '../../types/marketplace.ts'
import { AUTO_OFFER_WEEKDAYS, AUTO_OFFER_WEEKDAY_LABELS } from '../../types/autoOffer.ts'
import type { IAutoOfferListItem, AutoOfferWeekday, IAutoOfferFound } from '../../types/autoOffer.ts'

// ============================================================================
// Helpers PUROS da página de Ofertas Automáticas — fora do component para
// testar sem montar React (formatação, validação, badge de status).
// ============================================================================

export function categoryLabel(id: string): string {
  return PRODUCT_CATEGORY_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1)
}

export function labelForMarketplace(marketplace: string): string {
  return (MARKETPLACE_LABELS as Record<string, string>)[marketplace] ?? marketplace
}

export function shortDateTime(iso: string | Date | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

/** Data ISO → valor de <input type="date"> (YYYY-MM-DD) no fuso informado. */
export function toDateInputValue(iso: string | null, timeZone: string): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso))
}

export function toggleInList<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

/** Rótulos dos dias da semana (ordem canônica do catálogo mon..sun). */
export function labelForWeekday(day: AutoOfferWeekday): string {
  return AUTO_OFFER_WEEKDAY_LABELS[day]
}

export interface IAutoOfferFormShape {
  name: string
  categoriesCount: number
  windowStart: string
  windowEnd: string
  minInterval: number
  maxInterval: number
  repeatDays: number
  dailyPerGroup: string
  startDate: string
  endDate: string
  selectedGroups: number
  sendingLimit: number | null
  daysCount?: number
  /** Piso de frequência do plano (Plus 30 · Prime 10 · Ultra 2). */
  minGapMinutes?: number
  /** Teto diário de ofertas por grupo do plano (o servidor deriva da frequência). */
  planDailyPerGroup?: number
  /** Confirmação do aviso de intervalo < 5 min. */
  shortIntervalAck?: boolean
}

/** Categorias do catálogo + curadas, sem duplicar, na ordem recebida. */
export function mergeCategoryOptions(canonical: string[], curated: string[]): string[] {
  const merged: string[] = []
  for (const id of [...canonical, ...curated]) {
    if (!merged.includes(id)) merged.push(id)
  }
  return merged
}

/** Separa os ids selecionados pela origem (canônica × curada). */
export function splitCategories(
  selected: string[],
  canonical: string[],
  curated: string[],
): { canonical: string[]; curated: string[] } {
  const canonicalSet = new Set(canonical)
  const curatedSet = new Set(curated)
  return {
    canonical: selected.filter((id) => canonicalSet.has(id)),
    curated: selected.filter((id) => !canonicalSet.has(id) && curatedSet.has(id)),
  }
}

export function childrenOf(tree: readonly CategoryTreeNode[], parentId: string): CategoryTreeNode[] {
  return tree.filter((node) => node.parent === parentId)
}

export function isTileChecked(ids: readonly string[], parentId: string, tree: readonly CategoryTreeNode[]): boolean {
  if (ids.includes(parentId)) return true
  return childrenOf(tree, parentId).some((child) => ids.includes(child.id))
}

export function toggleTile(ids: readonly string[], parentId: string, tree: readonly CategoryTreeNode[]): string[] {
  if (ids.includes(parentId)) return ids.filter((id) => id !== parentId)
  const children = childrenOf(tree, parentId)
  if (children.some((child) => ids.includes(child.id))) {
    const childIds = new Set(children.map((child) => child.id))
    return ids.filter((id) => !childIds.has(id))
  }
  return [...ids, parentId]
}

export function toggleSubcategory(ids: readonly string[], subId: string, tree: readonly CategoryTreeNode[]): string[] {
  if (ids.includes(subId)) return ids.filter((id) => id !== subId)
  const parentId = tree.find((node) => node.id === subId)?.parent
  const withoutParent = parentId ? ids.filter((id) => id !== parentId) : [...ids]
  return [...withoutParent, subId]
}

/** Busca sem caixa/acentos. */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export function offersStepError({
  name,
  categoriesCount,
  maxCategories = 30,
}: {
  name: string
  categoriesCount: number
  maxCategories?: number
}): string | null {
  if (name.trim().length < 1) return 'Informe um nome.'
  if (name.trim().length > 80) return 'O nome deve ter até 80 caracteres.'
  if (categoriesCount === 0) return 'Escolha ao menos uma categoria.'
  if (categoriesCount > maxCategories) return `Escolha no máximo ${maxCategories} categorias.`
  return null
}

export function scheduleStepError({
  windowStart,
  windowEnd,
  minInterval,
  maxInterval,
  repeatDays,
  dailyPerGroup,
  startDate,
  endDate,
  daysCount,
  minGapMinutes = 2,
  planDailyPerGroup = 0,
  shortIntervalAck = false,
}: {
  windowStart: string
  windowEnd: string
  minInterval: number
  maxInterval: number
  repeatDays: number
  dailyPerGroup: string
  startDate: string
  endDate: string
  daysCount?: number
  /** Piso de frequência do plano (ex.: Plus 30, Prime 10, Ultra 2). */
  minGapMinutes?: number
  /** Teto diário por grupo do plano (0 = não configurado). */
  planDailyPerGroup?: number
  /** Confirmação explícita do aviso de intervalo curto (< 5 min). */
  shortIntervalAck?: boolean
}): string | null {
  const gap = Math.max(2, Math.round(minGapMinutes))
  if (windowStart.length < 4 || windowEnd.length < 4) return 'Informe os horários da janela (HH:MM).'
  if (windowStart >= windowEnd) return 'O horário de início deve ser antes do fim.'
  if (minInterval < gap || maxInterval < gap || minInterval > 1440 || maxInterval > 1440) {
    return gap > 2
      ? `Seu plano permite disparos a cada ${gap} minutos, no mínimo. Faça upgrade para reduzir.`
      : `Intervalo mínimo de ${gap} minutos (por grupo).`
  }
  if (minInterval > maxInterval) return 'O intervalo mínimo não pode ser maior que o máximo.'
  if (minInterval < 5 && !shortIntervalAck) {
    return 'Confirme o aviso de intervalo curto (risco de bloqueio do WhatsApp) antes de salvar.'
  }
  if (repeatDays < 0 || repeatDays > 30) return 'Evitar repetidos: entre 0 e 30 dias.'
  if (dailyPerGroup !== '' && (Number(dailyPerGroup) < 1 || Number(dailyPerGroup) > 1000)) {
    return 'Ofertas/dia por grupo: entre 1 e 1000.'
  }
  // Teto do PLANO: antes o formulário aceitava 42 e a automação parava no 15º
  // envio com "Cota/gap/janela esgotados" (caso 25/11/2026).
  if (planDailyPerGroup > 0 && dailyPerGroup !== '' && Number(dailyPerGroup) > planDailyPerGroup) {
    return `Seu plano permite até ${planDailyPerGroup} ofertas por dia por grupo. Ajuste o limite ou faça upgrade.`
  }
  if (startDate && endDate && startDate > endDate) {
    return 'A data de término deve ser depois do início.'
  }
  if (daysCount === 0) return 'Selecione ao menos um dia da semana.'
  return null
}

export function destinationsStepError({
  selectedGroups,
  sendingLimit,
}: {
  selectedGroups: number
  sendingLimit: number | null
}): string | null {
  if (sendingLimit !== null && selectedGroups > sendingLimit) {
    return `Selecione no máximo ${sendingLimit} grupo(s) — limite do seu plano.`
  }
  return null
}

/** Validação de FORMULÁRIO (client) — mesma ordem/mensagens da página. */
export function composeFormValidationError(form: IAutoOfferFormShape): string | null {
  return offersStepError(form) ?? scheduleStepError(form) ?? destinationsStepError(form)
}

// ---------------------------------------------------------------------------
// Frequência por PLANO (23/11/2026, atualizada 01/12/2026): o intervalo abaixo
// do piso do plano NÃO é escondido — aparece bloqueado com o plano que libera
// (Plus 30 · Prime 10 · Ultra 2), para o usuário ver o que ganha no upgrade.
// ---------------------------------------------------------------------------

export const INTERVAL_PRESETS = [2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240]

/** Fallback quando a API ainda não manda o catálogo (`intervalPlans`). */
export const PLAN_FOR_INTERVAL: Record<number, string> = {
  2: 'Ultra',
  10: 'Prime',
  15: 'Prime',
  30: 'Plus',
}

/** Plano vendável + piso de intervalo (vem de `GET /plan-limits`). */
export interface IIntervalPlan {
  name: string
  nickname: string
  priceCents: number
  minSendGapMinutes: number
}

export interface IIntervalOption {
  value: number
  label: string
  locked: boolean
  /** Plano que libera este intervalo (quando bloqueado). */
  hint?: string
}

/** Plano MAIS BARATO do catálogo que libera o intervalo (piso ≤ valor). */
export function cheapestPlanForInterval(
  value: number,
  plans: readonly IIntervalPlan[] | undefined,
): IIntervalPlan | null {
  if (!plans?.length) return null
  const eligible = plans
    .filter((plan) => plan.minSendGapMinutes <= value)
    .sort((a, b) => a.priceCents - b.priceCents)
  return eligible[0] ?? null
}

/** Preço em centavos → "R$ 29,90". */
export function formatPriceBRL(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`
}

export function buildIntervalOptions(
  minGapMinutes: number,
  extra: number[] = [],
  intervalPlans?: readonly IIntervalPlan[],
): IIntervalOption[] {
  const gap = Math.max(1, Math.round(minGapMinutes))
  return [...new Set([...INTERVAL_PRESETS, ...extra])]
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b)
    .map((value) => {
      if (value >= gap) return { value, label: `${value} min`, locked: false }
      const plan = cheapestPlanForInterval(value, intervalPlans)
      return {
        value,
        label: `${value} min`,
        locked: true,
        hint: plan ? `Plano ${plan.name} (${formatPriceBRL(plan.priceCents)}/mês)` : `Plano ${PLAN_FOR_INTERVAL[value] ?? 'superior'}`,
      }
    })
}

/** Junta rótulos em português: "A", "A e B", "A, B e C". */
export function joinPt(items: string[]): string {
  if (items.length === 0) return ''
  if (items.length === 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`
}

/** Resumo dos dias/horários/frequência da etapa de programação. */
export function scheduleSummary({
  days,
  windowStart,
  windowEnd,
  minInterval,
  maxInterval,
}: {
  days: AutoOfferWeekday[]
  windowStart: string
  windowEnd: string
  minInterval: number
  maxInterval: number
}): string {
  const ordered = AUTO_OFFER_WEEKDAYS.filter((day) => days.includes(day))
  const dayText =
    ordered.length === AUTO_OFFER_WEEKDAYS.length
      ? 'Todos os dias'
      : ordered.length === 0
        ? 'Nenhum dia selecionado'
        : ordered.map((day) => AUTO_OFFER_WEEKDAY_LABELS[day]).join(', ')
  return `${dayText}, das ${windowStart} às ${windowEnd} · Intervalos de ${minInterval} a ${maxInterval} min`
}

/** Resumo em duas linhas da automação (etapa de destinos). */
export function automationSummary({
  name,
  marketplaces,
  categoriesCount,
  scheduleText,
  dailyPerGroup,
  groupsCount,
}: {
  name: string
  marketplaces: string[]
  categoriesCount: number
  scheduleText: string
  dailyPerGroup: number | null
  groupsCount: number
}): [string, string] {
  const platforms = marketplaces.length ? joinPt(marketplaces.map(labelForMarketplace)) : 'Todas as plataformas'
  const categoryText = categoriesCount === 1 ? '1 categoria' : `${categoriesCount} categorias`
  const groupText = groupsCount === 1 ? '1 grupo' : `${groupsCount} grupos`
  const dailyText = dailyPerGroup ? ` · Até ${dailyPerGroup} ofertas/dia por grupo` : ''
  return [
    `${name} · ${platforms} · ${categoryText}`,
    `${scheduleText}${dailyText} · ${groupText}`,
  ]
}

/** Badge da ÚLTIMA execução (variante + rótulo) para a lista de automações. */
export function lastExecutionBadge(
  last: NonNullable<IAutoOfferListItem['lastExecution']>,
): { variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; label: string } {
  switch (last.status) {
    case 'COMPLETED':
      return { variant: 'success', label: `Última: concluída (${last.scheduledCount} agendada${last.scheduledCount === 1 ? '' : 's'})` }
    case 'PARTIAL':
      return { variant: 'warning', label: 'Última: parcial' }
    case 'FAILED':
      return { variant: 'danger', label: 'Última: falhou' }
    case 'RUNNING':
      return { variant: 'info', label: 'Última: executando' }
    default:
      return { variant: 'neutral', label: 'Última: pulada' }
  }
}

/**
 * Motivo ACIONÁVEL da última execução — em vez de deixar só "Última: pulada".
 * Ex.: Shopee sem App ID + Senha (`SEARCH_CREDENTIALS_MISSING`), limite do
 * plano, timeout. `NO_ELIGIBLE_PRODUCTS` é o caso normal (nada no momento) e
 * não vira aviso, senão a linha fica poluída a cada ciclo.
 */
export interface LastExecutionAction {
  label: string
  to: string
}

/**
 * Ação que RESOLVE o motivo exibido. Sem isso o cliente lia
 * "Conecte a Shopee com App ID e a Senha da API" e não sabia onde clicar
 * (caso real 24/11/2026: credencial salva pela metade, automação parada).
 */
export function lastExecutionAction(code: string | null | undefined): LastExecutionAction | null {
  switch (code) {
    // SEARCH_CREDENTIALS_REJECTED = credencial recusada pelo provedor
    // (ex.: Shopee 10035, App ID sem acesso à API oficial) — também se resolve
    // em Plataformas.
    case 'SEARCH_CREDENTIALS_MISSING':
    case 'SEARCH_CREDENTIALS_REJECTED':
    case 'ATTRIBUTION_MISSING':
      return { label: 'Reconectar plataforma', to: '/settings/platforms' }
    // Erros de plano/limite (inclui cota diária de ofertas) → upgrade.
    case 'MARKETPLACE_NOT_IN_PLAN':
    case 'FEATURE_NOT_IN_PLAN':
    case 'CONFIG_EXCEEDS_PLAN':
    case 'PAYMENT_REQUIRED':
    case 'DAILY_OFFER_LIMIT_REACHED':
    case 'HOURLY_LIMIT_REACHED':
    case 'LIMIT_REACHED':
      return { label: 'Ver planos', to: '/planos' }
    case 'GROUP_NOT_AVAILABLE':
      return { label: 'Ver grupos', to: '/sending-groups' }
    default:
      return null
  }
}

export function lastExecutionMessage(
  last: NonNullable<IAutoOfferListItem['lastExecution']>,
): { tone: 'warning' | 'danger'; text: string; action: LastExecutionAction | null } | null {
  const error = last.error
  if (!error) return null
  if (error.code === 'NO_ELIGIBLE_PRODUCTS') return null
  return {
    tone: last.status === 'FAILED' ? 'danger' : 'warning',
    text: error.message,
    action: lastExecutionAction(error.code),
  }
}

/**
 * Prévia INTERNA: título, preço, plataforma e comissão de CADA oferta.
 * ⛔ DEC-010: comissão é dado interno do afiliado — nunca entra no anúncio
 * enviado aos grupos de clientes (ver `helpers/renderTemplate` no backend).
 */
export function previewOffersSummary(offers: IAutoOfferFound[]): Array<{
  key: string
  title: string
  marketplace: string
  price: number | null
  commissionPercent: number | null
  commissionValue: number | null
}> {
  return offers.map((offer) => ({
    key: offer.key,
    title: offer.title,
    marketplace: labelForMarketplace(offer.marketplace),
    price: offer.currentPrice,
    commissionPercent: offer.commissionPercent,
    commissionValue: offer.commissionValue,
  }))
}

/**
 * Aplica uma mudança de categorias respeitando o TETO do plano/servidor.
 * Acima do teto a ação é ignorada (`blocked`) — a UI mostra o aviso e não
 * deixa o usuário montar um payload que a API vai recusar.
 */
export function applyCategoryChange(
  current: readonly string[],
  next: readonly string[],
  maxCategories: number,
): { ids: string[]; blocked: boolean } {
  const unique = [...new Set(next)]
  if (unique.length > maxCategories) return { ids: [...current], blocked: true }
  return { ids: unique, blocked: false }
}
