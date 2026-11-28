import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'

import { renderView } from '../../test/render.tsx'
import PrivacyPolicyPage from './PrivacyPolicyPage.tsx'
import TermsPage from './TermsPage.tsx'
import DataDeletionPage from './DataDeletionPage.tsx'

// ============================================================================
// Páginas legais públicas (links exigidos pela Meta e pela LGPD).
// Renderizam sem autenticação e precisam citar os dados das plataformas.
// ============================================================================

async function render(page: ReactElement) {
  return renderView(<MemoryRouter>{page}</MemoryRouter>)
}

describe('páginas legais públicas', () => {
  it('política de privacidade cita Meta, LGPD e contato', async () => {
    const { container, unmount } = await render(<PrivacyPolicyPage />)
    const text = container.textContent ?? ''

    expect(text).toContain('Política de Privacidade')
    expect(text).toContain('Instagram')
    expect(text).toContain('Threads')
    expect(text).toContain('Facebook')
    expect(text).toContain('LGPD')
    expect(text).toContain('suporte@vupia.com.br')
    expect(text).toContain('não é afiliado')

    await unmount()
  })

  it('termos descrevem uso aceitável e integrações de terceiros', async () => {
    const { container, unmount } = await render(<TermsPage />)
    const text = container.textContent ?? ''

    expect(text).toContain('Termos de Uso')
    expect(text).toContain('Uso aceitável')
    expect(text).toContain('Integrações de terceiros')
    expect(text).toContain('Política de Privacidade')

    await unmount()
  })

  it('exclusão de dados explica revogação e prazo', async () => {
    const { container, unmount } = await render(<DataDeletionPage />)
    const text = container.textContent ?? ''

    expect(text).toContain('Exclusão de dados')
    expect(text).toContain('Instagram')
    expect(text).toContain('Threads')
    expect(text).toContain('Facebook')
    expect(text).toContain('30 dias')
    expect(text).toContain('suporte@vupia.com.br')

    await unmount()
  })
})
