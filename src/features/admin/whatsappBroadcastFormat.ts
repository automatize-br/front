// ============================================================================
// Formatação do comunicado via WhatsApp (admin) — funções puras e testáveis.
// ============================================================================

/** Data/hora curta em pt-BR (ex.: "29/10, 14:32"). */
export function formatBroadcastDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/**
 * Estimativa da fila: (n-1) intervalos, na média entre min e max.
 * Ex.: 10 destinatários com 0–3 min → ~4,5 × 9 = 41 min.
 */
export function estimateBroadcastQueue(
  recipients: number,
  minMinutes: number,
  maxMinutes: number,
): string {
  if (!Number.isFinite(recipients) || recipients <= 1) return 'imediato'
  const min = Math.max(0, Number.isFinite(minMinutes) ? minMinutes : 0)
  const max = Math.max(min, Number.isFinite(maxMinutes) ? maxMinutes : min)
  const totalMinutes = ((min + max) / 2) * (recipients - 1)
  if (totalMinutes < 60) return `~${Math.round(totalMinutes)} min`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = Math.round(totalMinutes % 60)
  return `~${hours}h${String(minutes).padStart(2, '0')}`
}
