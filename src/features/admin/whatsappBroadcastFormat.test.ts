import { describe, expect, it } from 'vitest'
import { estimateBroadcastQueue, formatBroadcastDateTime } from './whatsappBroadcastFormat.ts'

describe('comunicado WhatsApp — formatação', () => {
  it('estimativa usa (n-1) × média dos intervalos', () => {
    // 10 destinatários, 0–3 min → média 1,5 × 9 = 13,5 → ~14 min
    expect(estimateBroadcastQueue(10, 0, 3)).toBe('~14 min')
    // 2 destinatários, 2–4 min → 3 min → ~3 min
    expect(estimateBroadcastQueue(2, 2, 4)).toBe('~3 min')
    // fila longa vira horas: 61 × média 1,5 = 90 min
    expect(estimateBroadcastQueue(61, 0, 3)).toBe('~1h30')
  })

  it('0 ou 1 destinatário é imediato', () => {
    expect(estimateBroadcastQueue(0, 0, 3)).toBe('imediato')
    expect(estimateBroadcastQueue(1, 5, 10)).toBe('imediato')
  })

  it('intervalo invertido é normalizado (nunca negativo)', () => {
    // max < min → max é normalizado para min (10) → 10 × 2 = 20
    expect(estimateBroadcastQueue(3, 10, 2)).toBe('~20 min')
  })

  it('data inválida/vazia vira travessão', () => {
    expect(formatBroadcastDateTime(null)).toBe('—')
    expect(formatBroadcastDateTime('')).toBe('—')
    expect(formatBroadcastDateTime('não é data')).toBe('—')
  })

  it('data válida sai em pt-BR curto', () => {
    const formatted = formatBroadcastDateTime('2026-10-29T17:32:00.000Z')
    expect(formatted).toMatch(/\d{2}\/\d{2}, \d{2}:\d{2}/)
  })
})
