import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../../components/Logo.tsx'

// ============================================================================
// Layout das páginas legais PÚBLICAS (privacidade, termos e exclusão de dados).
//
// Precisa abrir sem login: é o link que a Meta (e qualquer visitante) acessa
// no App Review. Não usa AuthLayout/DashboardLayout de propósito.
// ============================================================================

interface LegalLayoutProps {
  title: string
  updatedAt: string
  children: ReactNode
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  )
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

export default function LegalLayout({ title, updatedAt, children }: LegalLayoutProps) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link to="/" aria-label="Vupia — início">
            <Logo size="md" />
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <Link className="text-muted transition-colors hover:text-ink" to="/termos">
              Termos
            </Link>
            <Link className="text-muted transition-colors hover:text-ink" to="/privacidade">
              Privacidade
            </Link>
            <Link
              className="text-muted transition-colors hover:text-ink"
              to="/exclusao-de-dados"
            >
              Exclusão de dados
            </Link>
            <Link className="font-medium text-primary hover:underline" to="/login">
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted">Última atualização: {updatedAt}</p>
        <div className="mt-8 space-y-7">{children}</div>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto max-w-3xl space-y-1 px-6 py-6 text-xs text-muted">
          <p>Vupia — automação de WhatsApp e engajamento em redes sociais.</p>
          <p>
            Contato:{' '}
            <a className="text-primary hover:underline" href="mailto:suporte@vupia.com.br">
              suporte@vupia.com.br
            </a>
          </p>
          <p>
            Este aplicativo não é afiliado, patrocinado ou endossado pela Meta Platforms, Inc.
          </p>
        </div>
      </footer>
    </div>
  )
}
