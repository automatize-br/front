import { describe, expect, it } from 'vitest'
import { PLAN_UNLIMITED, formatPlanLimit, isUnlimitedLimit } from './planLimit.ts'

describe('planLimit', () => {
  it('reconhece o teto interno como ilimitado', () => {
    expect(isUnlimitedLimit(PLAN_UNLIMITED)).toBe(true)
    expect(isUnlimitedLimit(PLAN_UNLIMITED + 1)).toBe(true)
    expect(isUnlimitedLimit(0)).toBe(false)
    expect(isUnlimitedLimit(10)).toBe(false)
    expect(isUnlimitedLimit(null)).toBe(false)
    expect(isUnlimitedLimit(undefined)).toBe(false)
  })

  it('formata limites para o usuário (nunca mostra 9999)', () => {
    expect(formatPlanLimit(3)).toBe('3')
    expect(formatPlanLimit(0)).toBe('0')
    expect(formatPlanLimit(PLAN_UNLIMITED)).toBe('ilimitado')
    expect(formatPlanLimit(null)).toBe('…')
    expect(formatPlanLimit(undefined)).toBe('…')
  })
})
