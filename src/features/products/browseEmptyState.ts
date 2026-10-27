export interface BrowseEmptyInput {
  hasCollected: boolean
  unavailableText: string | null
  quality: string | null
  discardedTotal: number
  discardedParts: string[]
}

export interface BrowseEmptyCopy {
  title: string
  description: string
}

/**
 * Copy do estado vazio da coleta. Distingue indisponibilidade (503/degradado),
 * página sem cards (`no_cards`), HTML grande demais e descarte por filtros —
 * nunca transforma ausência de ofertas em erro.
 */
export function browseEmptyCopy(input: BrowseEmptyInput): BrowseEmptyCopy {
  if (input.unavailableText) {
    return { title: 'Coleta indisponível', description: input.unavailableText }
  }
  if (!input.hasCollected) {
    return {
      title: 'Nenhuma oferta coletada',
      description: "Escolha uma plataforma, categoria ou termo e clique em 'Coletar ofertas'.",
    }
  }
  if (input.quality === 'html_too_large_after_trim') {
    return {
      title: 'Página muito grande para extrair',
      description: 'O conteúdo desta página excedeu o limite de extração. Tente outra categoria, termo ou página.',
    }
  }
  if (input.quality === 'all_rejected') {
    return {
      title: 'Nenhum produto identificado',
      description:
        'Os cards encontrados não foram reconhecidos como produto. Tente outra categoria, termo ou página.',
    }
  }
  if (input.quality === 'no_cards' && input.discardedTotal === 0) {
    return {
      title: 'Página sem cards de produto',
      description:
        'A página abriu, mas não foram encontrados cards de oferta. Pode ser uma página montada por JavaScript ou um layout novo — tente outra categoria/página.',
    }
  }
  if (input.discardedTotal > 0) {
    return {
      title: 'Ofertas descartadas',
      description: `${input.discardedTotal} oferta(s) descartada(s): ${input.discardedParts.join(', ')}. Ajuste o termo/categoria ou tente outra página.`,
    }
  }
  return {
    title: 'Nenhuma oferta encontrada',
    description: 'A página não retornou ofertas para esta busca. Tente outro termo, categoria ou plataforma.',
  }
}
