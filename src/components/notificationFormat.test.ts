import { describe, it, expect } from 'vitest'
import { formatRelativeTime } from './notificationFormat.ts'

describe('notificationFormat — formatRelativeTime', () => {
  it('a hora do aviso aparece de forma relativa', () => {
    const now = new Date(2026, 10, 30, 14, 0)

    expect(formatRelativeTime(new Date(2026, 10, 30, 13, 59, 40).toISOString(), now)).toBe('agora')
    expect(formatRelativeTime(new Date(2026, 10, 30, 13, 55).toISOString(), now)).toBe('há 5 min')
    expect(formatRelativeTime(new Date(2026, 10, 30, 11, 0).toISOString(), now)).toBe('há 3 h')
    expect(formatRelativeTime(new Date(2026, 10, 29, 19, 27).toISOString(), now)).toBe('ontem, 19:27')
    expect(formatRelativeTime(new Date(2026, 9, 15, 9, 5).toISOString(), now)).toBe('15/10, 09:05')
    expect(formatRelativeTime('não é uma data', now)).toBe('')
  })
})
