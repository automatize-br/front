// Metadados de indisponibilidade do backend (pool de extractors).
// Módulo sem dependências de app para poder ser usado pelo apiClient e pelo
// queryClient sem criar ciclo de imports.

export type SystemStatus = 'ok' | 'degraded' | 'unavailable'

/** `Retry-After` aceita segundos ("30") ou data HTTP ("Wed, 21 Oct 2026 07:28:00 GMT"). */
export function parseRetryAfterMs(raw: unknown): number | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null
  const value = raw.trim()
  if (/^\d+$/.test(value)) return Number(value) * 1000
  const date = Date.parse(value)
  if (!Number.isFinite(date)) return null
  return Math.max(0, date - Date.now())
}

export function parseSystemStatus(raw: unknown): SystemStatus | null {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return value === 'ok' || value === 'degraded' || value === 'unavailable' ? value : null
}

/**
 * Retry automático (react-query) só para falhas transitórias de rede.
 * 503/429 com `Retry-After` e indisponibilidade explícita NÃO devem ser
 * repetidos às cegas — o usuário decide e a UI mostra o prazo.
 */
export function shouldRetryRequest(failureCount: number, error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status
  if (status === 503 || status === 429 || status === 502 || status === 504) return false
  const headers = (error as { response?: { headers?: Record<string, unknown> } })?.response?.headers
  if (headers && (headers['retry-after'] !== undefined || headers['x-system-status'] === 'unavailable')) return false
  return failureCount < 1
}

/** Mensagem amigável para indisponibilidade temporária (503/Retry-After). */
export function unavailableMessage(retryAfterMs: number | null): string {
  if (retryAfterMs === null || retryAfterMs <= 0) {
    return 'Coleta temporariamente indisponível. Tente novamente em instantes.'
  }
  const seconds = Math.ceil(retryAfterMs / 1000)
  const wait = seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds}s`
  return `Coleta temporariamente indisponível. Tente novamente em ${wait}.`
}
