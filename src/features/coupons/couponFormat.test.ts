import { describe, it, expect } from 'vitest'
import {
  centsToMoney,
  computeCouponPrice,
  formatCouponBenefit,
  formatCouponCondition,
  formatCouponMessageBenefit,
  formatCouponOnlyMessage,
  formatCouponValidity,
  isoToSaoPauloParts,
  parseMoneyToCents,
  toSaoPauloIso,
} from './couponFormat.ts'

// ============================================================================
// TESTES — formatadores de cupom (valores em centavos e fuso de Brasília).
// ============================================================================

describe('couponFormat — benefício e condição', () => {
  it('frete grátis', () => {
    expect(
      formatCouponBenefit({ benefitType: 'free_shipping', discountType: null, discountValue: null, maxDiscountCents: null }),
    ).toBe('Frete grátis')
  })

  it('percentual com e sem limite', () => {
    expect(
      formatCouponBenefit({ benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: null }),
    ).toBe('10%')
    expect(
      formatCouponBenefit({ benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: 3000 }),
    ).toBe('10% • até R$ 30')
    expect(
      formatCouponBenefit({ benefitType: 'discount', discountType: 'percent', discountValue: 12.5, maxDiscountCents: null }),
    ).toBe('12,5%')
  })

  it('valor fixo em centavos', () => {
    expect(
      formatCouponBenefit({ benefitType: 'discount', discountType: 'fixed', discountValue: 2000, maxDiscountCents: null }),
    ).toBe('R$ 20 de desconto')
    expect(
      formatCouponBenefit({ benefitType: 'discount', discountType: 'fixed', discountValue: 2990, maxDiscountCents: null }),
    ).toBe('R$ 29,90 de desconto')
  })

  it('compra mínima', () => {
    expect(formatCouponCondition({ minPurchaseCents: 10000 })).toBe('Mín. R$ 100')
    expect(formatCouponCondition({ minPurchaseCents: 10050 })).toBe('Mín. R$ 100,50')
    expect(formatCouponCondition({ minPurchaseCents: null })).toBeNull()
  })
})

describe('couponFormat — validade e fuso', () => {
  it('data e hora em America/Sao_Paulo', () => {
    expect(formatCouponValidity({ endsAt: '2026-12-01T02:59:00.000Z' })).toBe('30/11/2026, 23:59')
    expect(formatCouponValidity({ endsAt: null })).toBe('Sem data informada')
  })

  it('converte dia + hora de Brasília para ISO', () => {
    expect(toSaoPauloIso('2026-11-30', '23:59')).toBe('2026-12-01T02:59:00.000Z')
    expect(toSaoPauloIso('2026-11-30', '')).toBe('2026-11-30T03:00:00.000Z')
    expect(toSaoPauloIso('2026-11-30', '', '23:59')).toBe('2026-12-01T02:59:00.000Z')
    expect(toSaoPauloIso('', '23:59')).toBeNull()
  })

  it('faz o inverso para preencher a edição', () => {
    expect(isoToSaoPauloParts('2026-12-01T02:59:00.000Z')).toEqual({ day: '2026-11-30', time: '23:59' })
    expect(isoToSaoPauloParts(null)).toEqual({ day: '', time: '' })
  })
})

describe('couponFormat — mensagem e preço com cupom', () => {
  it('benefício no formato da mensagem (sempre com centavos)', () => {
    expect(
      formatCouponMessageBenefit({ benefitType: 'free_shipping', discountType: null, discountValue: null, maxDiscountCents: null }),
    ).toBe('Frete grátis')
    expect(
      formatCouponMessageBenefit({ benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: null }),
    ).toBe('10% de desconto')
    expect(
      formatCouponMessageBenefit({ benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: 3000 }),
    ).toBe('10% de desconto (até R$ 30,00)')
    expect(
      formatCouponMessageBenefit({ benefitType: 'discount', discountType: 'fixed', discountValue: 2000, maxDiscountCents: null }),
    ).toBe('R$ 20,00 de desconto')
  })

  it('calcula o preço final com percentual e limite', () => {
    expect(
      computeCouponPrice(
        { benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: null, minPurchaseCents: null },
        21990,
      ),
    ).toBe(19791)
    expect(
      computeCouponPrice(
        { benefitType: 'discount', discountType: 'percent', discountValue: 10, maxDiscountCents: 3000, minPurchaseCents: null },
        50000,
      ),
    ).toBe(47000)
  })

  it('calcula o preço final com valor fixo', () => {
    expect(
      computeCouponPrice(
        { benefitType: 'discount', discountType: 'fixed', discountValue: 2000, maxDiscountCents: null, minPurchaseCents: null },
        21990,
      ),
    ).toBe(19990)
  })

  it('não calcula quando a compra mínima não é atingida ou o preço zera', () => {
    expect(
      computeCouponPrice(
        { benefitType: 'discount', discountType: 'fixed', discountValue: 2000, maxDiscountCents: null, minPurchaseCents: 30000 },
        21990,
      ),
    ).toBeNull()
    expect(
      computeCouponPrice(
        { benefitType: 'discount', discountType: 'fixed', discountValue: 21990, maxDiscountCents: null, minPurchaseCents: null },
        21990,
      ),
    ).toBeNull()
  })

  it('não calcula para frete grátis', () => {
    expect(
      computeCouponPrice(
        { benefitType: 'free_shipping', discountType: null, discountValue: null, maxDiscountCents: null, minPurchaseCents: null },
        21990,
      ),
    ).toBeNull()
  })
})

describe('couponFormat — mensagem somente cupom', () => {
  it('monta as linhas existentes na ordem', () => {
    expect(
      formatCouponOnlyMessage({
        marketplace: 'shopee',
        benefitType: 'discount',
        discountType: 'percent',
        discountValue: 10,
        maxDiscountCents: 3000,
        minPurchaseCents: 10000,
        code: 'X',
        redeemUrl: 'https://s.shopee.com.br/cupom',
        scopeType: 'stores',
        scopeStores: ['Loja 1', 'Loja 2', 'Loja 3', 'Loja 4', 'Loja 5', 'Loja 6'],
        scopeProducts: [],
        scopeCategories: [],
        endsAt: '2026-12-01T02:59:00.000Z',
      }),
    ).toBe(
      [
        '🎟️ *Cupom Shopee*',
        '💸 10% de desconto (até R$ 30,00)',
        '🛒 Compra mínima: R$ 100,00',
        '🏷️ Código: X',
        '🔗 Resgate: https://s.shopee.com.br/cupom',
        '📌 Lojas participantes: Loja 1, Loja 2, Loja 3, Loja 4, Loja 5',
        '⏰ Válido até 30/11/2026, 23:59',
      ].join('\n'),
    )
  })

  it('omite linhas sem dado e usa o escopo de produtos/categorias', () => {
    expect(
      formatCouponOnlyMessage({
        marketplace: 'amazon',
        benefitType: 'free_shipping',
        discountType: null,
        discountValue: null,
        maxDiscountCents: null,
        minPurchaseCents: null,
        code: null,
        redeemUrl: null,
        scopeType: 'products',
        scopeStores: [],
        scopeProducts: ['https://amazon.com.br/dp/1'],
        scopeCategories: [],
        endsAt: null,
      }),
    ).toBe(['🎟️ *Cupom Amazon*', '💸 Frete grátis', '📌 Válido em produtos selecionados'].join('\n'))
  })
})

describe('couponFormat — dinheiro', () => {
  it('converte texto em centavos', () => {
    expect(parseMoneyToCents('29,90')).toBe(2990)
    expect(parseMoneyToCents('1.234,56')).toBe(123456)
    expect(parseMoneyToCents('29')).toBe(2900)
    expect(parseMoneyToCents('29.90')).toBe(2990)
    expect(parseMoneyToCents('')).toBeNull()
    expect(parseMoneyToCents('   ')).toBeNull()
  })

  it('converte centavos em texto', () => {
    expect(centsToMoney(2990)).toBe('29,90')
    expect(centsToMoney(2000)).toBe('20,00')
    expect(centsToMoney(null)).toBe('')
  })
})
