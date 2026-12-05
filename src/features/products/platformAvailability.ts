import type { Marketplace } from '../../types/marketplace.ts'

// ============================================================================
// Por que uma plataforma pode (ou não) ser buscada em "Explorar ofertas".
//
// REGRA DE PRODUTO (04/12/2026): a plataforma NÃO usa mais scrapping. Só entra
// quem tem API oficial de busca (Shopee, Mercado Livre, Amazon, AliExpress e
// TikTok Shop) E a conta conectada. As demais continuam disponíveis para link,
// mas não aparecem como fonte de busca.
//
// O limite de disparos do plano NUNCA entra nesta conta: busca é livre — o
// limite só avisa sobre ENVIO.
// ============================================================================

export type PlatformMode = 'api-search' | 'affiliation' | 'soon'

export interface PlatformState {
  mode: PlatformMode
  /** Busca por ESTA tela (API oficial + conta conectada). */
  usable: boolean
  /** Sempre true — o seletor nunca bloqueia. */
  selectable: true
  hint: string
}

export function platformState(input: {
  /** `search` da capacidade: 'api' = busca por API oficial. */
  search: 'api' | 'none' | undefined
  connected: boolean
}): PlatformState {
  const { search, connected } = input

  if (search === 'api') {
    if (connected) {
      return { mode: 'api-search', usable: true, selectable: true, hint: 'Busca pela API oficial' }
    }
    return {
      mode: 'affiliation',
      usable: false,
      selectable: true,
      hint: 'Conecte a API para buscar ofertas',
    }
  }

  return { mode: 'soon', usable: false, selectable: true, hint: 'Sem API de busca' }
}

/** Título do painel quando a plataforma não busca aqui (ou busca por API). */
export function platformGuidanceTitle(mode: PlatformMode, label: string): string {
  if (mode === 'api-search') return `${label} pesquisa pela API oficial`
  if (mode === 'affiliation') return `${label} ainda não está conectada`
  return `${label} não tem API de busca`
}

export type { Marketplace }
