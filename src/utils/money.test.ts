import { describe, expect, it } from 'vitest'
import { centsToInput, parseAmountToCents } from './money.ts'

describe('money', () => {
  it('converte o que o usuário digita para centavos', () => {
    expect(parseAmountToCents('14,90')).toBe(1490)
    expect(parseAmountToCents('14.90')).toBe(1490)
    expect(parseAmountToCents('R$ 29,90')).toBe(2990)
    expect(parseAmountToCents('1.234,56')).toBe(123456)
    expect(parseAmountToCents('121,71')).toBe(12171)
    expect(parseAmountToCents('570,91')).toBe(57091)
    expect(parseAmountToCents('')).toBeNull()
    expect(parseAmountToCents('abc')).toBeNull()
  })

  it('formata centavos para edição', () => {
    expect(centsToInput(1490)).toBe('14,90')
    expect(centsToInput(12171)).toBe('121,71')
    expect(centsToInput(null)).toBe('')
    expect(centsToInput(undefined)).toBe('')
  })
})
