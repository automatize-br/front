import { describe, it, expect } from 'vitest'
import { platformState } from './platformAvailability.ts'

// ============================================================================
// "Explorar ofertas" agora é 100% API oficial: só plataformas com search='api'
// e conta conectada são usáveis. Nenhum caminho depende de scrapping/rotas.
// ============================================================================

describe('platformAvailability — somente API oficial', () => {
  it('API de busca + conta conectada → usável', () => {
    const state = platformState({ search: 'api', connected: true })
    expect(state.mode).toBe('api-search')
    expect(state.usable).toBe(true)
    expect(state.selectable).toBe(true)
  })

  it('API de busca sem conta conectada → orienta a conectar (não usável)', () => {
    const state = platformState({ search: 'api', connected: false })
    expect(state.mode).toBe('affiliation')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
  })

  it('plataforma sem API de busca → não usável na busca (continua selecionável)', () => {
    const state = platformState({ search: 'none', connected: true })
    expect(state.mode).toBe('soon')
    expect(state.usable).toBe(false)
    expect(state.selectable).toBe(true)
  })
})
