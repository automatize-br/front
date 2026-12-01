// ============================================================================
// Conversão de valores em reais digitados pelo usuário ↔ centavos.
// Usado no painel admin (links de checkout por gateway).
// ============================================================================

/** "14,90" | "14.90" | "R$ 14,90" | "1.234,56" → centavos. `null` se vazio/ inválido. */
export function parseAmountToCents(value: string): number | null {
  if (!value) return null
  // Remove símbolos e separador de milhar; vírgula vira ponto decimal.
  const clean = value
    .replace(/[^\d,.]/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.')
  if (!clean.trim()) return null
  const amount = Number(clean)
  return Number.isFinite(amount) ? Math.round(amount * 100) : null
}

/** 1490 → "14,90" (para editar no formulário). */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return ''
  return (cents / 100).toFixed(2).replace('.', ',')
}
