import { describe, expect, it } from 'vitest'
import {
  deltaPercent,
  deltaPoints,
  formatCurrencyCents,
  formatDelta,
  formatDayShort,
} from './metricsData.ts'

describe('metricsData', () => {
  describe('formatCurrencyCents', () => {
    it('formata centavos em reais com duas casas', () => {
      expect(formatCurrencyCents(218764)).toBe('R$ 2.187,64')
      expect(formatCurrencyCents(0)).toBe('R$ 0,00')
    })
  })

  describe('deltaPercent', () => {
    it('calcula a variação percentual com uma casa', () => {
      expect(deltaPercent(120, 100)).toBe(20)
      expect(deltaPercent(80, 100)).toBe(-20)
      expect(deltaPercent(110, 98)).toBe(12.2)
    })

    it('retorna null quando não há base anterior', () => {
      expect(deltaPercent(10, 0)).toBeNull()
    })
  })

  describe('formatDelta', () => {
    it('formata com sinal e vírgula', () => {
      expect(formatDelta(22.3)).toBe('+22,3%')
      expect(formatDelta(-5)).toBe('-5,0%')
      expect(formatDelta(0)).toBe('0,0%')
    })
  })

  describe('deltaPoints', () => {
    it('formata a diferença em pontos percentuais', () => {
      expect(deltaPoints(1.9, 1.6)).toBe('+0,3 p.p.')
      expect(deltaPoints(1.2, 1.5)).toBe('-0,3 p.p.')
    })

    it('retorna null quando algum lado não tem valor', () => {
      expect(deltaPoints(null, 1.5)).toBeNull()
      expect(deltaPoints(1.5, null)).toBeNull()
    })
  })

  describe('formatDayShort', () => {
    it('formata o dia como DD/MM', () => {
      expect(formatDayShort('2026-10-18')).toBe('18/10')
    })
  })
})
