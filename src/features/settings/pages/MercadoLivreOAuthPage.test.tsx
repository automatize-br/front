import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { renderView } from '../../../test/render.tsx'
import MercadoLivreOAuthPage from './MercadoLivreOAuthPage.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'

// ============================================================================
// TESTES — retorno do OAuth do Mercado Livre no FRONT.
// O ML redireciona para /oauth/mercadolivre?code&state; a página captura o
// código e envia para a API (nunca redireciona para api-scrapping.vupia.com.br).
// ============================================================================

vi.mock('../../../services/marketplaceApi.ts', () => ({
  marketplaceApi: {
    connectMercadoLivreOAuth: vi.fn(),
  },
}))

const connect = vi.mocked(marketplaceApi.connectMercadoLivreOAuth)

async function renderAt(path: string) {
  const result = await renderView(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/oauth/mercadolivre" element={<MercadoLivreOAuthPage />} />
        <Route path="/settings/platforms" element={<div>PLATAFORMAS</div>} />
      </Routes>
    </MemoryRouter>,
  )
  // Flush do efeito assíncrono (connect → setState).
  await act(async () => {
    await Promise.resolve()
  })
  return result
}

describe('MercadoLivreOAuthPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
  })

  it('captura o code+state e envia para a API (sem redirecionar para a API)', async () => {
    sessionStorage.setItem('ml_oauth_state', 'state-1')
    connect.mockResolvedValue({
      authorized: true,
      expiresAt: null,
      mlUserId: 80342595,
      scope: 'read',
    })

    const { container, unmount } = await renderAt('/oauth/mercadolivre?code=TG-123&state=state-1')

    expect(connect).toHaveBeenCalledWith('TG-123', 'state-1')
    expect(container.textContent).toContain('Mercado Livre autorizado')
    expect(container.textContent).not.toContain('api-scrapping.vupia.com.br')
    unmount()
  })

  it('sem state no sessionStorage (ou na URL) → bloqueia (CSRF)', async () => {
    const { container, unmount } = await renderAt('/oauth/mercadolivre?code=TG-123&state=state-1')
    expect(connect).not.toHaveBeenCalled()
    expect(container.textContent).toContain('sessão de autorização não confere')
    unmount()
  })

  it('sem code → mostra erro e não chama a API', async () => {
    const { container, unmount } = await renderAt('/oauth/mercadolivre')

    expect(connect).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Código de autorização não encontrado')
    unmount()
  })

  it('state divergente → bloqueia (proteção contra código de outra sessão)', async () => {
    sessionStorage.setItem('ml_oauth_state', 'state-1')
    const { container, unmount } = await renderAt('/oauth/mercadolivre?code=TG-123&state=state-2')

    expect(connect).not.toHaveBeenCalled()
    expect(container.textContent).toContain('sessão de autorização não confere')
    unmount()
  })

  it('erro da API (código expirado) → mostra a mensagem', async () => {
    sessionStorage.setItem('ml_oauth_state', 'state-1')
    connect.mockRejectedValue(new Error('Não foi possível autorizar o Mercado Livre. O código expirou ou já foi usado.'))

    const { container, unmount } = await renderAt('/oauth/mercadolivre?code=TG-123&state=state-1')

    expect(connect).toHaveBeenCalledWith('TG-123', 'state-1')
    expect(container.textContent).toContain('código expirou')
    unmount()
  })

  it('erro devolvido pelo ML (error=access_denied) → mostra erro sem chamar a API', async () => {
    const { container, unmount } = await renderAt('/oauth/mercadolivre?error=access_denied&state=state-1')

    expect(connect).not.toHaveBeenCalled()
    expect(container.textContent).toContain('recusou a autorização')
    unmount()
  })
})
