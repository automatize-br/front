import { describe, it, expect } from 'vitest'
import { isSendLimitReached } from './sendLimit.ts'

// ============================================================================
// TESTES — aviso de limite de disparos (INFORMATIVO, nunca bloqueante).
// `dailyUserTotal` 0/ausente = sem teto → nunca "atingido".
// ============================================================================

describe('isSendLimitReached', () => {
  it('sem usage → false', () => {
    expect(isSendLimitReached(null)).toBe(false)
    expect(isSendLimitReached(undefined)).toBe(false)
  })

  it('plano sem teto (0) nunca atinge o limite', () => {
    expect(isSendLimitReached({ dailyUserTotal: 0, remaining: 0 })).toBe(false)
    expect(isSendLimitReached({ dailyUserTotal: 0, remaining: null })).toBe(false)
  })

  it('ainda tem cota → false', () => {
    expect(isSendLimitReached({ dailyUserTotal: 100, remaining: 12 })).toBe(false)
  })

  it('cota zerada → true', () => {
    expect(isSendLimitReached({ dailyUserTotal: 100, remaining: 0 })).toBe(true)
  })

  it('cota estourada (negativa) → true', () => {
    expect(isSendLimitReached({ dailyUserTotal: 100, remaining: -3 })).toBe(true)
  })

  it('remaining nulo (teto configurado) → false (não afirma o que não sabe)', () => {
    expect(isSendLimitReached({ dailyUserTotal: 100, remaining: null })).toBe(false)
  })
})
