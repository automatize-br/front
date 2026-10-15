import { describe, it, expect } from 'vitest'
import {
  categoryLabel,
  labelForMarketplace,
  shortDateTime,
  toggleInList,
  composeFormValidationError,
  lastExecutionBadge,
} from './helpers.ts'
import { PRODUCT_CATEGORY_LABELS, MARKETPLACE_LABELS } from '../../types/marketplace.ts'

// ============================================================================
// TESTES UNITÁRIOS — helpers puros da página de Ofertas Automáticas
// (validação do formulário, badges da última execução, formatação, toggle)
// ============================================================================

const FORM_OK = {
  name: 'Achadinhos',
  categoriesCount: 1,
  windowStart: '08:00',
  windowEnd: '22:00',
  minInterval: 40,
  maxInterval: 70,
  repeatDays: 7,
  dailyPerGroup: '',
  startDate: '',
  endDate: '',
  selectedGroups: 2,
  sendingLimit: null as number | null,
}

describe('autoOffers/helpers', () => {
  it('composeFormValidationError: vazio quando o form é válido e erro na PRIMEIRA violação', () => {
    expect(composeFormValidationError(FORM_OK)).toBe(null)
    expect(composeFormValidationError({ ...FORM_OK, name: ' ' })).toBe('Informe um nome.')
    expect(composeFormValidationError({ ...FORM_OK, name: 'a'.repeat(81) })).toBe('O nome deve ter até 80 caracteres.')
    expect(composeFormValidationError({ ...FORM_OK, categoriesCount: 0 })).toBe('Escolha ao menos uma categoria.')
    expect(composeFormValidationError({ ...FORM_OK, windowStart: '8' })).toBe('Informe os horários da janela (HH:MM).')
    expect(composeFormValidationError({ ...FORM_OK, windowStart: '23:00' })).toBe('O horário de início deve ser antes do fim.')
    expect(composeFormValidationError({ ...FORM_OK, minInterval: 0 })).toBe('Intervalo entre 1 e 1440 minutos.')
    expect(composeFormValidationError({ ...FORM_OK, minInterval: 80 })).toBe('O intervalo mínimo não pode ser maior que o máximo.')
    expect(composeFormValidationError({ ...FORM_OK, repeatDays: 31 })).toBe('Evitar repetidos: entre 0 e 30 dias.')
    expect(composeFormValidationError({ ...FORM_OK, dailyPerGroup: '0' })).toBe('Ofertas/dia por grupo: entre 1 e 1000.')
    expect(composeFormValidationError({ ...FORM_OK, startDate: '2026-02-10', endDate: '2026-02-09' })).toBe('A data de término deve ser depois do início.')
    expect(composeFormValidationError({ ...FORM_OK, selectedGroups: 4, sendingLimit: 3 })).toBe(
      'Selecione no máximo 3 grupo(s) — limite do seu plano.',
    )
  })

  it('lastExecutionBadge: variante por status + plural de agendadas + fallback', () => {
    expect(lastExecutionBadge({ status: 'COMPLETED', scheduledCount: 1, startedAt: '', error: null })).toEqual({
      variant: 'success',
      label: 'Última: concluída (1 agendada)',
    })
    expect(lastExecutionBadge({ status: 'COMPLETED', scheduledCount: 3, startedAt: '', error: null }).label).toBe('Última: concluída (3 agendadas)')
    expect(lastExecutionBadge({ status: 'PARTIAL', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('warning')
    expect(lastExecutionBadge({ status: 'FAILED', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('danger')
    expect(lastExecutionBadge({ status: 'RUNNING', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('info')
    expect(lastExecutionBadge({ status: 'SKIPPED', scheduledCount: 0, startedAt: '', error: null }).label).toBe('Última: pulada')
  })

  it('toggleInList: adiciona e remove idempotente', () => {
    let ids: string[] = []
    ids = toggleInList(ids, 'a')
    ids = toggleInList(ids, 'b')
    expect(ids).toEqual(['a', 'b'])
    ids = toggleInList(ids, 'a')
    expect(ids).toEqual(['b'])
    ids = toggleInList(ids, 'b')
    expect(ids).toEqual([])
  })

  it('categoryLabel / labelForMarketplace: catálogo + fallback capitalizado', () => {
    expect(categoryLabel('eletronicos')).toBe(PRODUCT_CATEGORY_LABELS['eletronicos'])
    expect(categoryLabel('categoria-curada-x')).toBe('Categoria-curada-x')
    expect(labelForMarketplace('shopee')).toBe(MARKETPLACE_LABELS['shopee'])
    expect(labelForMarketplace('lojazinha')).toBe('lojazinha')
  })

  it('shortDateTime: null → "—"; data válida → formato pt-BR', () => {
    expect(shortDateTime(null)).toBe('—')
    const formatted = shortDateTime('2026-02-10T15:30:00Z')
    expect(formatted).toMatch(/\/2026/)
    expect(formatted).toMatch(/:/)
  })
})
