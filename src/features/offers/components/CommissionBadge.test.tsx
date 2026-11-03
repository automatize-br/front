import { describe, it, expect } from 'vitest'
import { renderView } from '../../../test/render.tsx'
import CommissionBadge from './CommissionBadge.tsx'
import { commissionLabel, commissionOf, commissionValueOf } from './commission.ts'

// ============================================================================
// TESTES — CommissionBadge / commission ("Minhas ofertas")
// A comissão vem da plataforma (Shopee) em % e em R$ (centavos). O selo só
// aparece quando há dado: nada é inventado. Tela interna — a comissão não vai
// no anúncio enviado aos grupos (DEC-010).
// ============================================================================

// O Intl usa espaço NÃO separável depois de "R$" (U+00A0) — normaliza p/ comparar.
const NBSP = String.fromCharCode(160)
const plain = (value: string): string => value.split(NBSP).join(' ')
const text = (container: HTMLElement): string => plain(container.textContent ?? '')

describe('offers — CommissionBadge', () => {
  it('mostra percentual E valor em reais', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: 12, commissionValue: 455 }} />,
    )
    expect(text(container)).toBe('Comissão 12% · R$ 4,55')
    await unmount()
  })

  it('mostra só o percentual quando a plataforma não manda o valor', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: 36, commissionValue: null }} />,
    )
    expect(text(container)).toBe('Comissão 36%')
    await unmount()
  })

  it('mostra só o valor quando a plataforma não manda o percentual', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: null, commissionValue: 2090 }} />,
    )
    expect(text(container)).toBe('Comissão R$ 20,90')
    await unmount()
  })

  it('não renderiza nada sem comissão informada (padrão antigo)', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: null, commissionValue: null }} />,
    )
    expect(text(container)).toBe('')
    await unmount()
  })

  it('com showUnknown avisa "Comissão não informada" em vez de sumir', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: null, commissionValue: null }} showUnknown />,
    )
    expect(text(container)).toBe('Comissão não informada')
    await unmount()
  })

  it('também estima o R$ quando só a taxa vem (preço informado)', async () => {
    const { container, unmount } = await renderView(
      <CommissionBadge product={{ commissionPercent: 36, commissionValue: null }} priceCents={12990} />,
    )
    expect(text(container)).toBe('Comissão 36% · R$ 46,76')
    await unmount()
  })
})

describe('offers — commission', () => {
  it('commissionOf devolve null quando não há dado', () => {
    expect(commissionOf({ commissionPercent: null, commissionValue: null })).toBeNull()
    expect(commissionOf({ commissionPercent: 0, commissionValue: 0 })).toEqual({ percent: 0, value: 0 })
  })

  it('commissionLabel formata com vírgula decimal (pt-BR)', () => {
    expect(plain(commissionLabel({ commissionPercent: 7.5, commissionValue: 1119 }))).toBe('7,5% · R$ 11,19')
  })
})

describe('offers — commissionValueOf (valor em R$ a partir do preço)', () => {
  it('calcula em centavos e arredonda (espelha a API)', () => {
    expect(commissionValueOf(12990, 36)).toBe(4676) // 129,90 × 36% = 46,764
    expect(commissionValueOf(1000, 7)).toBe(70)
    expect(commissionValueOf(999, 33)).toBe(330)
  })

  it('sem preço ou sem taxa → null (nunca inventa)', () => {
    expect(commissionValueOf(null, 10)).toBeNull()
    expect(commissionValueOf(1000, null)).toBeNull()
  })

  it('valores inválidos → null', () => {
    expect(commissionValueOf(-1, 10)).toBeNull()
    expect(commissionValueOf(1000, -1)).toBeNull()
    expect(commissionValueOf(1000, 101)).toBeNull()
  })
})
