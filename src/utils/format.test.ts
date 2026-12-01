import { describe, it, expect } from 'vitest'

import { formatBRL, formatDate, maskPhone, maskCep, formatCpfCnpj } from './format.ts'

// Intl usa espaço NÃO-QUEBRÁVEL (U+00A0) em moeda — normaliza p/ comparar
const normalize = (value: string): string => value.replace(/\u00a0/g, ' ')

describe('formatBRL', () => {
  it('formata centavos em BRL', () => {
    expect(normalize(formatBRL(12990))).toBe('R$ 129,90')
    expect(normalize(formatBRL(0))).toBe('R$ 0,00')
    expect(normalize(formatBRL(199900))).toBe('R$ 1.999,00')
  })

  it('sem valor → travessão', () => {
    expect(formatBRL(null)).toBe('—')
    expect(formatBRL(undefined)).toBe('—')
  })
})

describe('formatDate', () => {
  it('formata ISO em data curta pt-BR', () => {
    expect(formatDate('2026-09-28T12:00:00Z')).toBe('28/09/2026')
  })

  it('sem valor → travessão', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate(undefined)).toBe('—')
    expect(formatDate('')).toBe('—')
  })
})

describe('maskPhone', () => {
  it('máscara de celular (11 dígitos)', () => {
    expect(maskPhone('71988943924')).toBe('(71) 9 8894-3924')
  })

  it('máscara de fixo (10 dígitos)', () => {
    expect(maskPhone('7188943924')).toBe('(71) 8894-3924')
  })

  it('parciais e lixo', () => {
    expect(maskPhone('')).toBe('')
    expect(maskPhone('71')).toBe('71')
    expect(maskPhone('7188')).toBe('(71) 88')
    expect(maskPhone('(71) 98894-3924')).toBe('(71) 9 8894-3924')
    expect(maskPhone('7198894392412345')).toBe('(71) 9 8894-3924') // limita a 11
  })
})

describe('maskCep', () => {
  it('máscara de CEP', () => {
    expect(maskCep('41600270')).toBe('41600-270')
    expect(maskCep('416002701')).toBe('41600-270') // limita a 8
    expect(maskCep('416')).toBe('416')
    expect(maskCep('')).toBe('')
  })
})

describe('formatCpfCnpj', () => {
  it('formata CPF (11 dígitos)', () => {
    expect(formatCpfCnpj('02713944554')).toBe('027.139.445-54')
  })

  it('formata CNPJ (14 dígitos)', () => {
    expect(formatCpfCnpj('12345678000190')).toBe('12.345.678/0001-90')
  })

  it('ignora caracteres não numéricos e limita o tamanho', () => {
    expect(formatCpfCnpj('027.139.445-54')).toBe('027.139.445-54')
    expect(formatCpfCnpj('abc123')).toBe('123')
    expect(formatCpfCnpj('123456780001909999')).toBe('12.345.678/0001-90')
  })
})
