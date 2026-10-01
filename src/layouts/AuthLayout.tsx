import { Outlet } from 'react-router-dom'
import Logo from '../components/Logo.tsx'
import panelArt from '../assets/banner.webp'

// ============================================================================
// AuthLayout — espelha o mock: formulário CLARO à esquerda (42%) + painel de
// ARTE escuro à direita (58%). Mobile: só o formulário.
// ============================================================================

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen bg-surface">
      {/* Formulário (esquerda, claro) */}
      <main className="flex w-full items-center justify-center px-6 py-10 lg:w-[42%] lg:px-[clamp(2rem,5vw,4.5rem)] lg:py-6">
        <div className="w-full max-w-[440px]">
          <Logo size="lg" className="mb-6" />
          <Outlet />
        </div>
      </main>

      {/* Painel de arte (direita) — imagem do mock */}
      <aside className="relative hidden flex-1 overflow-hidden lg:block">
        <img
          src={panelArt}
          alt="Encontre. Organize. Compartilhe. — as melhores ofertas das grandes lojas, prontas para o seu próximo envio."
          className="h-full w-full object-cover object-center"
        />
      </aside>
    </div>
  )
}
