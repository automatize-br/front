import { describe, expect, it } from 'vitest'
import { browseEmptyCopy } from './browseEmptyState.ts'

const base = { hasCollected: true, unavailableText: null, quality: null, discardedTotal: 0, discardedParts: [] }

describe('browseEmptyCopy', () => {
  it('indisponibilidade tem precedência e usa o texto com Retry-After', () => {
    const copy = browseEmptyCopy({ ...base, unavailableText: 'Coleta temporariamente indisponível. Tente novamente em 30s.' })
    expect(copy.title).toBe('Coleta indisponível')
    expect(copy.description).toContain('30s')
  })

  it('antes de coletar, orienta a coletar (não parece erro)', () => {
    const copy = browseEmptyCopy({ ...base, hasCollected: false })
    expect(copy.title).toBe('Nenhuma oferta coletada')
    expect(copy.description).toContain('Coletar ofertas')
  })

  it('NO_CARDS tem estado próprio, distinto de "nada encontrado"', () => {
    const copy = browseEmptyCopy({ ...base, quality: 'no_cards' })
    expect(copy.title).toBe('Página sem cards de produto')
    expect(copy.title).not.toBe('Nenhuma oferta encontrada')
  })

  it('HTML acima do limite tem copy própria', () => {
    expect(browseEmptyCopy({ ...base, quality: 'html_too_large_after_trim' }).title).toContain('muito grande')
  })

  it('todos os cards rejeitados tem copy própria (all_rejected)', () => {
    const copy = browseEmptyCopy({ ...base, quality: 'all_rejected' })
    expect(copy.title).toBe('Nenhum produto identificado')
    expect(copy.title).not.toBe('Página sem cards de produto')
  })

  it('descartes mostram contadores', () => {
    const copy = browseEmptyCopy({ ...base, discardedTotal: 3, discardedParts: ['2 sem preço', '1 sem imagem'] })
    expect(copy.title).toBe('Ofertas descartadas')
    expect(copy.description).toContain('2 sem preço')
  })

  it('sem motivo específico, usa o vazio genérico', () => {
    expect(browseEmptyCopy(base).title).toBe('Nenhuma oferta encontrada')
  })
})
