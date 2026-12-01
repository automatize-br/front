// ============================================================================
// Capas dos cards da Loja (front). O `coverUrl` da API tem prioridade; quando
// ausente, usamos a capa local (referência do mock) por `code`.
// ============================================================================
import conexoes from '../../assets/store/conexoes.webp'
import packVideos from '../../assets/store/pack-videos.webp'
import guiaOfertas from '../../assets/store/guia-ofertas.webp'
import templatesGrupos from '../../assets/store/templates-grupos.webp'
import packCriativos from '../../assets/store/pack-criativos.webp'
import produtoEmBreve from '../../assets/store/produto-em-breve.webp'

const CONNECTIONS = ['mais-1-conexao', 'mais-1-conexao-anual', 'mais-5-conexoes', 'mais-5-conexoes-anual', 'mais-10-conexoes']

export const STORE_COVERS: Record<string, string> = {
  ...Object.fromEntries(CONNECTIONS.map((code) => [code, conexoes])),
  'pack-videos': packVideos,
  'guia-ofertas': guiaOfertas,
  'templates-grupos': templatesGrupos,
  'pack-criativos': packCriativos,
  'novo-produto': produtoEmBreve,
}

export function coverFor(code: string, apiCover: string | null): string | null {
  return apiCover ?? STORE_COVERS[code] ?? null
}
