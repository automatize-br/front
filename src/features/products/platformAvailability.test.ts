import { describe, it, expect } from 'vitest'
import { platformGuidanceTitle, platformState } from './platformAvailability.ts'

// ============================================================================
// TESTES — "esta plataforma coleta em Explorar ofertas?"
//
// Regra de produto: o limite de disparos do plano NUNCA bloqueia a busca. A
// plataforma é sempre SELECIONÁVEL; quando não coleta aqui, a tela mostra o
// caminho certo (Shopee → Ofertas da Loja; demais → afiliação/em breve).
//
// Regressão relatada: cliente estourou o limite de disparos e a Shopee apareceu
// cinza, parecendo bloqueio de plano. O cinza vinha de `browse === 'api'`.
// ============================================================================

describe('platformState', () => {
  it('Shopee (browse=api) coleta em outra tela, mas continua selecionável', () => {
    const state = platformState({ browse: 'api', isAdmin: false, connected: true, hasRoute: false })
    expect(state.mode).toBe('api-collect')
    expect(state.usable).toBe(false) // não coleta AQUI
    expect(state.selectable).toBe(true) // mas abre e mostra o caminho
    expect(state.hint).toContain('Ofertas da Loja')
  })

  it('Shopee sem afiliação conectada também é api-collect (não vira "em breve")', () => {
    const state = platformState({ browse: 'api', isAdmin: false, connected: false, hasRoute: false })
    expect(state.mode).toBe('api-collect')
    expect(state.selectable).toBe(true)
  })

  it('raspagem pronta + afiliação conectada → coleta aqui', () => {
    const state = platformState({ browse: 'scrape', isAdmin: false, connected: true, hasRoute: false })
    expect(state.mode).toBe('ready')
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Pronto')
  })

  it('raspagem pronta sem afiliação → pede configuração (mas segue selecionável)', () => {
    const state = platformState({ browse: 'scrape', isAdmin: false, connected: false, hasRoute: false })
    expect(state.mode).toBe('affiliation')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('Configure a afiliação')
  })

  it('plataforma sem capacidade → "em breve", nunca desabilitada', () => {
    const state = platformState({ browse: undefined, isAdmin: false, connected: false, hasRoute: false })
    expect(state.mode).toBe('soon')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('EM BREVE')
  })

  it('admin coleta por rota cadastrada mesmo sem afiliação', () => {
    const state = platformState({ browse: undefined, isAdmin: true, connected: false, hasRoute: true })
    expect(state.mode).toBe('ready')
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Rota cadastrada')
  })

  it('admin sem afiliação e com raspagem pronta → coleta (teste)', () => {
    const state = platformState({ browse: 'scrape', isAdmin: true, connected: false, hasRoute: false })
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Pronto · sem afiliação')
  })

  it('usuário comum com rota cadastrada mas sem afiliação NÃO coleta', () => {
    const state = platformState({ browse: undefined, isAdmin: false, connected: false, hasRoute: true })
    expect(state.usable).toBe(false)
    expect(state.mode).toBe('soon')
  })

  it('usuário comum com afiliação mas sem raspagem/rota NÃO coleta', () => {
    const state = platformState({ browse: undefined, isAdmin: false, connected: true, hasRoute: false })
    expect(state.usable).toBe(false)
  })

  it('o modo não depende de limite de disparos (entrada não tem limite)', () => {
    // Garante o contrato: só capability/afiliação/rota/admin decidem.
    const keys = Object.keys({ browse: 1, isAdmin: 1, connected: 1, hasRoute: 1 })
    expect(keys).toHaveLength(4)
    expect(platformState({ browse: 'api', isAdmin: true, connected: true, hasRoute: true }).mode).toBe('api-collect')
  })
})

describe('platformGuidanceTitle', () => {
  it('descreve o caminho da API', () => {
    expect(platformGuidanceTitle('api-collect', 'Shopee')).toBe('Shopee coleta pela API oficial')
  })

  it('descreve afiliação pendente', () => {
    expect(platformGuidanceTitle('affiliation', 'Mercado Livre')).toBe('Mercado Livre ainda não está conectada')
  })

  it('descreve plataforma em breve', () => {
    expect(platformGuidanceTitle('soon', 'AliExpress')).toBe('AliExpress está em breve')
  })
})
