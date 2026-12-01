import { describe, expect, it } from 'vitest'
import {
  formatDayShort,
  formatPercent,
  formatSigned,
  rangeFromPreset,
  weekdayLabel,
} from './memberAnalysisData.ts'

describe('memberAnalysisData', () => {
  describe('rangeFromPreset', () => {
    const now = new Date(2026, 9, 18, 15, 30)

    it('7d inclui hoje e os 6 dias anteriores', () => {
      expect(rangeFromPreset('7d', now)).toEqual({ from: '2026-10-12', to: '2026-10-18' })
    })

    it('30d inclui hoje e os 29 dias anteriores', () => {
      expect(rangeFromPreset('30d', now)).toEqual({ from: '2026-09-19', to: '2026-10-18' })
    })

    it('90d inclui hoje e os 89 dias anteriores', () => {
      expect(rangeFromPreset('90d', now)).toEqual({ from: '2026-07-21', to: '2026-10-18' })
    })

    it('hoje cobre só o dia atual', () => {
      expect(rangeFromPreset('today', now)).toEqual({ from: '2026-10-18', to: '2026-10-18' })
    })

    it('ontem cobre só o dia anterior, mesmo na virada do mês', () => {
      const firstDayOfMonth = new Date(2026, 10, 1, 10, 0)
      expect(rangeFromPreset('yesterday', firstDayOfMonth)).toEqual({
        from: '2026-10-31',
        to: '2026-10-31',
      })
    })
  })

  describe('formatDayShort', () => {
    it('formata dia e mês com barra', () => {
      expect(formatDayShort('2026-10-18')).toBe('18/10')
      expect(formatDayShort('2026-01-05')).toBe('05/01')
    })
  })

  describe('formatSigned', () => {
    it('prefixa positivos com + e mantém negativos e zero', () => {
      expect(formatSigned(84)).toBe('+84')
      expect(formatSigned(-3)).toBe('-3')
      expect(formatSigned(0)).toBe('0')
    })
  })

  describe('formatPercent', () => {
    it('formata com vírgula e duas casas', () => {
      expect(formatPercent(2.09)).toBe('2,09%')
      expect(formatPercent(-3)).toBe('-3,00%')
    })
  })

  describe('weekdayLabel', () => {
    it('rotula domingo a sábado', () => {
      expect([0, 1, 2, 3, 4, 5, 6].map(weekdayLabel)).toEqual([
        'Dom',
        'Seg',
        'Ter',
        'Qua',
        'Qui',
        'Sex',
        'Sáb',
      ])
    })
  })
})
