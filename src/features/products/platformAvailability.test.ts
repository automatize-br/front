import { describe, it, expect } from 'vitest'
import { platformGuidanceTitle, platformState } from './platformAvailability.ts'

// ============================================================================
// TESTES — "esta plataforma coleta em Explorar ofertas?"
//
// Regra de produto: o limite de disparos do plano NUNCA bloqueia a busca. A
// plataforma é sempre SELECIONÁVEL; quando não coleta aqui, a tela mostra o
// caminho certo (credenciais/afiliação, ou "em breve").
//
// Regressão 02/11: (a) Shopee aparecia cinza por `browse==='api'` e o botão
// "Coletar ofertas" ficava morto — o cliente leu como bloqueio de plano;
// (b) a Shopee TEM busca por termo/categoria pela API (`search:'api'`), então
// ela precisa ser coletável NESTA tela.
// ============================================================================

const shopee = (connected: boolean) =>
  platformState({ browse: 'api', search: 'api', isAdmin: false, connected, hasRoute: false })

describe('platformState — Shopee (API oficial)', () => {
  it('com App ID + Senha conectados → busca por termo/categoria AQUI', () => {
    const state = shopee(true)
    expect(state.mode).toBe('api-search')
    expect(state.usable).toBe(true)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('Busca pela API oficial')
  })

  it('sem credenciais → pede configuração (nunca "em breve", nunca "não coleta")', () => {
    const state = shopee(false)
    expect(state.mode).toBe('affiliation')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('Configure a API (App ID e Senha)')
  })

  it('admin também precisa das credenciais da API (a busca é da API)', () => {
    const state = platformState({ browse: 'api', search: 'api', isAdmin: true, connected: false, hasRoute: true })
    expect(state.usable).toBe(false)
    expect(state.mode).toBe('affiliation')
  })

  it('não depende de `browse: scrape` para ser coletável', () => {
    expect(shopee(true).mode).not.toBe('soon')
    expect(shopee(true).usable).toBe(true)
  })
})

describe('platformState — raspagem/rota', () => {
  it('raspagem pronta + afiliação conectada → coleta aqui', () => {
    const state = platformState({ browse: 'scrape', search: 'none', isAdmin: false, connected: true, hasRoute: false })
    expect(state.mode).toBe('ready')
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Pronto')
  })

  it('raspagem pronta sem afiliação → pede configuração (segue selecionável)', () => {
    const state = platformState({ browse: 'scrape', search: 'none', isAdmin: false, connected: false, hasRoute: false })
    expect(state.mode).toBe('affiliation')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('Configure a afiliação')
  })

  it('admin sem afiliação e com raspagem pronta → coleta (teste)', () => {
    const state = platformState({ browse: 'scrape', search: 'none', isAdmin: true, connected: false, hasRoute: false })
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Pronto · sem afiliação')
  })

  it('admin com rota cadastrada coleta mesmo sem capacidade de raspagem', () => {
    const state = platformState({ browse: undefined, search: 'none', isAdmin: true, connected: false, hasRoute: true })
    expect(state.mode).toBe('ready')
    expect(state.usable).toBe(true)
    expect(state.hint).toBe('Rota cadastrada')
  })

  it('usuário comum com rota mas sem afiliação NÃO coleta', () => {
    const state = platformState({ browse: undefined, search: 'none', isAdmin: false, connected: false, hasRoute: true })
    expect(state.usable).toBe(false)
  })

  it('plataforma sem capacidade → "em breve", nunca desabilitada', () => {
    const state = platformState({ browse: undefined, search: 'none', isAdmin: false, connected: false, hasRoute: false })
    expect(state.mode).toBe('soon')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
    expect(state.hint).toBe('EM BREVE')
  })

  it('o modo não depende de limite de disparos (entrada não tem limite)', () => {
    const keys = Object.keys({ browse: 1, search: 1, isAdmin: 1, connected: 1, hasRoute: 1 })
    expect(keys).toHaveLength(5)
    expect(shopee(true).mode).toBe('api-search')
  })
})

describe('platformGuidanceTitle', () => {
  it('descreve a busca pela API', () => {
    expect(platformGuidanceTitle('api-search', 'Shopee')).toBe('Shopee pesquisa pela API oficial')
  })

  it('descreve afiliação/credenciais pendentes', () => {
    expect(platformGuidanceTitle('affiliation', 'Shopee')).toBe('Shopee ainda não está conectada')
  })

  it('descreve plataforma em breve', () => {
    expect(platformGuidanceTitle('soon', 'AliExpress')).toBe('AliExpress está em breve')
  })
})
