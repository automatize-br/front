import { PRODUCT_CATEGORY_LABELS, MARKETPLACE_LABELS } from '../../types/marketplace.ts'
import { AUTO_OFFER_WEEKDAY_LABELS } from '../../types/autoOffer.ts'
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
}

/** Validação de FORMULÁRIO (client) — mesma ordem/mensagens da página. */
export function composeFormValidationError(form: IAutoOfferFormShape): string | null {
  if (form.name.trim().length < 1) return 'Informe um nome.'
  if (form.name.trim().length > 80) return 'O nome deve ter até 80 caracteres.'
  if (form.categoriesCount === 0) return 'Escolha ao menos uma categoria.'
  if (form.windowStart.length < 4 || form.windowEnd.length < 4) return 'Informe os horários da janela (HH:MM).'
  if (form.windowStart >= form.windowEnd) return 'O horário de início deve ser antes do fim.'
  if (form.minInterval < 1 || form.maxInterval < 1 || form.minInterval > 1440 || form.maxInterval > 1440) {
    return 'Intervalo entre 1 e 1440 minutos.'
  }
  if (form.minInterval > form.maxInterval) return 'O intervalo mínimo não pode ser maior que o máximo.'
  if (form.repeatDays < 0 || form.repeatDays > 30) return 'Evitar repetidos: entre 0 e 30 dias.'
  if (form.dailyPerGroup !== '' && (Number(form.dailyPerGroup) < 1 || Number(form.dailyPerGroup) > 1000)) {
    return 'Ofertas/dia por grupo: entre 1 e 1000.'
  }
  if (form.startDate && form.endDate && form.startDate > form.endDate) {
    return 'A data de término deve ser depois do início.'
  }
  if (form.sendingLimit !== null && form.selectedGroups > form.sendingLimit) {
    return `Selecione no máximo ${form.sendingLimit} grupo(s) — limite do seu plano.`
  }
  return null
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

/** Prévia: título, preço e plataforma de CADA oferta (linha resumida). */
export function previewOffersSummary(offers: IAutoOfferFound[]): Array<{ key: string; title: string; marketplace: string; price: number | null }> {
  return offers.map((offer) => ({
    key: offer.key,
    title: offer.title,
    marketplace: labelForMarketplace(offer.marketplace),
    price: offer.currentPrice,
  }))
}
