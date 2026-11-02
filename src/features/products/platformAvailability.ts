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
//   'affiliation' → falta conectar a afiliação da plataforma
//   'api-collect' → coleta pela API oficial em "Ofertas da Loja" (Shopee)
//   'soon'        → plataforma ainda não liberada
// ============================================================================

export type PlatformMode = 'ready' | 'affiliation' | 'api-collect' | 'soon'

export interface PlatformState {
  mode: PlatformMode
  /** Coleta por ESTA tela (raspagem ou rota cadastrada). */
  usable: boolean
  /** Sempre true — o seletor nunca bloqueia. */
  selectable: true
  hint: string
}

export function platformState(input: {
  browse: 'scrape' | 'api' | 'soon' | undefined
  isAdmin: boolean
  connected: boolean
  hasRoute: boolean
}): PlatformState {
  const { browse, isAdmin, connected, hasRoute } = input
  const scrapeReady = browse === 'scrape'
  const usable = isAdmin ? scrapeReady || hasRoute : scrapeReady && connected

  if (browse === 'api') {
    return { mode: 'api-collect', usable: false, selectable: true, hint: 'Coleta pela API · Ofertas da Loja' }
  }
  if (usable) {
    const hint = scrapeReady && connected
      ? 'Pronto'
      : isAdmin
        ? hasRoute
          ? 'Rota cadastrada'
          : 'Pronto · sem afiliação'
        : 'Configure a afiliação'
    return { mode: 'ready', usable: true, selectable: true, hint }
  }
  if (scrapeReady) {
    return { mode: 'affiliation', usable: false, selectable: true, hint: 'Configure a afiliação' }
  }
  return { mode: 'soon', usable: false, selectable: true, hint: 'EM BREVE' }
}

/** Rótulo do título do painel quando a plataforma não coleta aqui. */
export function platformGuidanceTitle(mode: PlatformMode, label: string): string {
  if (mode === 'api-collect') return `${label} coleta pela API oficial`
  if (mode === 'affiliation') return `${label} ainda não está conectada`
  return `${label} está em breve`
}

export type { Marketplace }
