import { describe, it, expect } from 'vitest'
import { buildLevelOptions, makeLevelLabel } from './levelOptions.ts'
import type { IPlan } from '../../types/plan.ts'

// ============================================================================
// TESTES — opções de nível do Admin (Usuários)
// O seletor precisa listar os planos do BANCO. Era uma lista fixa e o plano
// "Free" criado em prod não aparecia para ser atribuído a um usuário.
// ============================================================================

const plan = (overrides: Partial<IPlan>): IPlan =>
  ({
    planId: overrides.nickname ?? 'id',
    name: 'Plano',
    nickname: 'plano',
    description: null,
    active: true,
    isSubscription: false,
    priceCents: 0,
    currency: 'BRL',
    interval: 'month',
    checkoutUrl: null,
    limits: {} as IPlan['limits'],
    features: [],
    highlight: false,
    order: 0,
    externalProductId: null,
    externalPriceId: null,
    perfectpayProductId: null,
    perfectpayPlanCode: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }) as IPlan

describe('admin — buildLevelOptions', () => {
  it('inclui um plano sem cobrança criado no banco (Free)', () => {
    const options = buildLevelOptions([plan({ nickname: 'free', name: 'Free' })], 'none')
    expect(options).toContainEqual({ value: 'free', label: 'Free' })
  })

  it('usa o NOME do plano, não o slug', () => {
    const options = buildLevelOptions([plan({ nickname: 'business-max', name: 'Business Max' })], null)
    expect(options.find((option) => option.value === 'business-max')?.label).toBe('Business Max')
  })

  it('inclui planos INATIVOS (o admin pode conceder mesmo fora da vitrine)', () => {
    const options = buildLevelOptions([plan({ nickname: 'lite', name: 'Lite', active: false })], null)
    expect(options.some((option) => option.value === 'lite')).toBe(true)
  })

  it('"Sem plano" vem primeiro e a ordem do banco é respeitada', () => {
    const options = buildLevelOptions(
      [
        plan({ nickname: 'business', name: 'Business', order: 20 }),
        plan({ nickname: 'essencial', name: 'Essencial', order: 10 }),
      ],
      'none',
    )
    expect(options.map((option) => option.value).slice(0, 3)).toEqual(['none', 'essencial', 'business'])
  })

  it('gift e admin continuam disponíveis mesmo sem linha no banco', () => {
    const options = buildLevelOptions([plan({ nickname: 'free', name: 'Free' })], null)
    expect(options.map((option) => option.value)).toEqual(expect.arrayContaining(['gift', 'admin']))
  })

  it('preserva o nível ATUAL quando o plano não está na lista', () => {
    const options = buildLevelOptions([], 'plano-antigo')
    expect(options).toContainEqual({ value: 'plano-antigo', label: 'plano-antigo' })
  })

  it('sem planos carregados, cai no fallback conhecido', () => {
    const options = buildLevelOptions(undefined, 'essencial')
    expect(options.map((option) => option.value)).toEqual(
      expect.arrayContaining(['none', 'essencial', 'gift', 'admin']),
    )
  })
})

describe('admin — makeLevelLabel', () => {
  it('usa o nome do plano do banco', () => {
    const levelLabel = makeLevelLabel([plan({ nickname: 'free', name: 'Free' })])
    expect(levelLabel('free')).toBe('Free')
  })

  it('cai no rótulo conhecido / valor cru quando não há plano', () => {
    const levelLabel = makeLevelLabel(undefined)
    expect(levelLabel('gift')).toBe('Gift')
    expect(levelLabel('nivel-estranho')).toBe('nivel-estranho')
    expect(levelLabel(null)).toBe('—')
  })
})
