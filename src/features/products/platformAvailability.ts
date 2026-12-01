import type { Marketplace } from '../../types/marketplace.ts'

// ============================================================================
// Por que uma plataforma pode (ou não) ser coletada em "Explorar ofertas".
//
// REGRA DE PRODUTO: o limite de disparos do plano NUNCA entra nesta conta. A
// busca de ofertas é livre — o limite só avisa sobre ENVIO.
//
// Mesmo quando a coleta não acontece por aqui, a plataforma continua
// SELECIONÁVEL (`selectable: true`): o usuário escolhe e a tela mostra o
// caminho certo. Item cinza que não abre nada parece bloqueio de plano.
//
//   'ready'       → coleta por raspagem/rota nesta tela
//   'affiliation' → falta conectar a afiliação/API da plataforma
//   'api-search'  → coleta por TERMO/CATEGORIA pela API oficial (Shopee)
//   'soon'        → plataforma ainda não liberada
//
// A Shopee (`browse: 'api'`, `search: 'api'`) é o caso especial: a coleta por
// URL de loja fica em "Ofertas da Loja", mas a busca por termo/categoria
// funciona AQUI pela mesma API (`productOfferV2`). Antes ela era tratada como
// "não coleta aqui" e o botão ficava morto — o usuário lia como bloqueio.
// ============================================================================

export type PlatformMode = 'ready' | 'affiliation' | 'api-search' | 'soon'

export interface PlatformState {
  mode: PlatformMode
  /** Coleta por ESTA tela (raspagem, rota ou busca pela API). */
  usable: boolean
  /** Sempre true — o seletor nunca bloqueia. */
  selectable: true
  hint: string
}

export function platformState(input: {
  browse: 'scrape' | 'api' | 'soon' | undefined
  /** `search` da capacidade: 'api' = busca por termo/categoria pela API oficial. */
  search: 'api' | 'scrape' | 'none' | undefined
  isAdmin: boolean
  connected: boolean
  hasRoute: boolean
}): PlatformState {
  const { browse, search, isAdmin, connected, hasRoute } = input

  // 1) Raspagem/rota nesta tela (Mercado Livre, Amazon, AliExpress, Shein...).
  if (browse === 'scrape') {
    const usable = isAdmin ? true : connected
    if (usable) {
      const hint = connected
        ? 'Pronto'
        : hasRoute
          ? 'Rota cadastrada'
          : 'Pronto · sem afiliação'
      return { mode: 'ready', usable: true, selectable: true, hint }
    }
    return { mode: 'affiliation', usable: false, selectable: true, hint: 'Configure a afiliação' }
  }

  // 2) Busca pela API oficial (Shopee): coleta por termo/categoria AQUI.
  //    Sem as credenciais (App ID + Senha), orienta a configurar em vez de
  //    deixar o botão morto sem explicação.
  if (search === 'api') {
    if (connected) {
      return { mode: 'api-search', usable: true, selectable: true, hint: 'Busca pela API oficial' }
    }
    return {
      mode: 'affiliation',
      usable: false,
      selectable: true,
      hint: 'Configure a API (App ID e Senha)',
    }
  }

  // 3) Admin com rota cadastrada coleta mesmo sem afiliação.
  if (isAdmin && hasRoute) {
    return { mode: 'ready', usable: true, selectable: true, hint: 'Rota cadastrada' }
  }

  return { mode: 'soon', usable: false, selectable: true, hint: 'EM BREVE' }
}

/** Título do painel quando a plataforma não coleta aqui (ou coleta por API). */
export function platformGuidanceTitle(mode: PlatformMode, label: string): string {
  if (mode === 'api-search') return `${label} pesquisa pela API oficial`
  if (mode === 'affiliation') return `${label} ainda não está conectada`
  return `${label} está em breve`
}

export type { Marketplace }
