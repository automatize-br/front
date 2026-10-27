import { describe, expect, it } from 'vitest'
import {
  parseRetryAfterMs,
  parseSystemStatus,
  shouldRetryRequest,
  unavailableMessage,
} from './apiErrorMeta.ts'

describe('parseRetryAfterMs', () => {
  it('aceita segundos', () => {
    expect(parseRetryAfterMs('30')).toBe(30000)
  })

  it('aceita data HTTP', () => {
    const when = new Date(Date.now() + 45_000).toUTCString()
    const parsed = parseRetryAfterMs(when)
    expect(parsed).not.toBeNull()
    expect(parsed!).toBeGreaterThan(30_000)
  })

  it('ignora lixo/vazio', () => {
    expect(parseRetryAfterMs('')).toBeNull()
    expect(parseRetryAfterMs('abc')).toBeNull()
    expect(parseRetryAfterMs(undefined)).toBeNull()
  })
})

describe('parseSystemStatus', () => {
  it('normaliza os três estados', () => {
    expect(parseSystemStatus('OK')).toBe('ok')
    expect(parseSystemStatus('degraded')).toBe('degraded')
    expect(parseSystemStatus(' unavailable ')).toBe('unavailable')
    expect(parseSystemStatus('outro')).toBeNull()
  })
})

describe('shouldRetryRequest', () => {
  it('não repete 503/429 mesmo no primeiro retry', () => {
    expect(shouldRetryRequest(0, { response: { status: 503 } })).toBe(false)
    expect(shouldRetryRequest(0, { response: { status: 429 } })).toBe(false)
    expect(shouldRetryRequest(0, { response: { status: 502 } })).toBe(false)
  })

  it('não repete quando há Retry-After ou pool unavailable', () => {
    expect(shouldRetryRequest(0, { response: { status: 500, headers: { 'retry-after': '10' } } })).toBe(false)
    expect(
      shouldRetryRequest(0, { response: { status: 500, headers: { 'x-system-status': 'unavailable' } } }),
    ).toBe(false)
  })

  it('permite 1 retry em erro de rede/500', () => {
    expect(shouldRetryRequest(0, new Error('Network Error'))).toBe(true)
    expect(shouldRetryRequest(1, new Error('Network Error'))).toBe(false)
    expect(shouldRetryRequest(0, { response: { status: 500 } })).toBe(true)
  })
})

describe('unavailableMessage', () => {
  it('respeita Retry-After em segundos e minutos', () => {
    expect(unavailableMessage(1500)).toContain('2s')
    expect(unavailableMessage(90_000)).toContain('2 min')
    expect(unavailableMessage(null)).toContain('instantes')
  })
})
