import { describe, it, expect } from 'vitest'
import { hiddenCommissionNote, splitShopeeWithoutCommission } from './commissionFilter.ts'

// ============================================================================
// TESTES — esconder SÓ card da Shopee sem comissão (Ofertas da Loja / Explorar
// ofertas). Nenhuma outra plataforma e nenhuma outra tela entra nesta regra.
// ============================================================================

interface Item {
  marketplace: string
  title: string
  commissionRate: number | null
}

const item = (title: string, marketplace: string, commissionRate: number | null): Item => ({
  marketplace,
  title,
  commissionRate,
})

describe('commissionFilter — Shopee sem comissão', () => {
  it('Shopee COM comissão continua visível', () => {
    const { visible, hidden } = splitShopeeWithoutCommission([item('Fone', 'shopee', 16)])
    expect(visible.map((entry) => entry.title)).toEqual(['Fone'])
    expect(hidden).toEqual([])
  })

  it('Shopee SEM comissão é ocultado', () => {
    const { visible, hidden } = splitShopeeWithoutCommission([item('Fone', 'shopee', null)])
    expect(visible).toEqual([])
    expect(hidden.map((entry) => entry.title)).toEqual(['Fone'])
  })

  it('outras plataformas NUNCA são ocultadas (mesmo sem comissão)', () => {
    const items = [
      item('Amazon sem comissão', 'amazon', null),
      item('ML sem comissão', 'mercadolivre', null),
      item('AliExpress com comissão', 'aliexpress', 8),
    ]
    const { visible, hidden } = splitShopeeWithoutCommission(items)
    expect(visible.map((entry) => entry.title)).toEqual([
      'Amazon sem comissão',
      'ML sem comissão',
      'AliExpress com comissão',
    ])
    expect(hidden).toEqual([])
  })

  it('lista mista: só a Shopee sem comissão sai, mantendo a ordem', () => {
    const items = [
      item('Shopee 1', 'shopee', 10),
      item('Shopee 2 (sem)', 'shopee', null),
      item('Amazon', 'amazon', null),
      item('Shopee 3', 'shopee', 5),
    ]
    const { visible, hidden } = splitShopeeWithoutCommission(items)
    expect(visible.map((entry) => entry.title)).toEqual(['Shopee 1', 'Amazon', 'Shopee 3'])
    expect(hidden.map((entry) => entry.title)).toEqual(['Shopee 2 (sem)'])
  })

  it('comissão 0 é dado VÁLIDO (não confundir com ausente)', () => {
    const { visible, hidden } = splitShopeeWithoutCommission([item('Shopee 0%', 'shopee', 0)])
    expect(visible.map((entry) => entry.title)).toEqual(['Shopee 0%'])
    expect(hidden).toEqual([])
  })

  it('não muta a lista original', () => {
    const items = [item('A', 'shopee', null), item('B', 'shopee', 3)]
    const before = [...items]
    splitShopeeWithoutCommission(items)
    expect(items).toEqual(before)
  })
})

describe('commissionFilter — aviso de ocultados', () => {
  it('sem ocultados não mostra aviso', () => {
    expect(hiddenCommissionNote(0)).toBeNull()
    expect(hiddenCommissionNote(-1)).toBeNull()
  })

  it('singular e plural', () => {
    expect(hiddenCommissionNote(1)).toBe('1 produto da Shopee sem comissão ocultado — a API não informou o retorno por venda.')
    expect(hiddenCommissionNote(3)).toBe('3 produtos da Shopee sem comissão ocultados — a API não informou o retorno por venda.')
  })
})
