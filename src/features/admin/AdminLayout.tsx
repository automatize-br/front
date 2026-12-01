import { NavLink, Outlet } from 'react-router-dom'
import { BarChart3, CreditCard, Gauge, Layers, Link2, Mail, MessageCircle, Package, ScrollText, Send, Server, ShieldAlert, ShoppingBag, Users, Webhook } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// ============================================================================
// Layout do Painel Administrativo — abas como ROTAS aninhadas (deep-link,
// back/forward e lazy por aba). Registre novas features AQUI para não divergir.
// ============================================================================

interface AdminTab {
  to: string
  label: string
  icon: LucideIcon
}

const ADMIN_TABS: AdminTab[] = [
  { to: '/admin/usuarios', label: 'Usuários', icon: Users },
  { to: '/admin/planos', label: 'Planos', icon: Layers },
  { to: '/admin/envios', label: 'Envios', icon: Send },
  { to: '/admin/produtos', label: 'Produtos', icon: ShoppingBag },
  { to: '/admin/catalogo', label: 'Catálogo', icon: Package },
  { to: '/admin/rotas-coleta', label: 'Rotas de coleta', icon: Link2 },
  { to: '/admin/servicos-extracao', label: 'Serviços de extração', icon: Server },
  { to: '/admin/monitor-precos', label: 'Monitor de preços', icon: ShieldAlert },
  { to: '/admin/uso-proxy', label: 'Uso do proxy', icon: Gauge },
  { to: '/admin/checkout-links', label: 'Checkout Links', icon: Link2 },
  { to: '/admin/plan-checkouts', label: 'Checkout por gateway', icon: CreditCard },
  { to: '/admin/cakto-events', label: 'Logs Cakto', icon: Webhook },
  { to: '/admin/assinaturas', label: 'Assinaturas', icon: BarChart3 },
  { to: '/admin/auditoria', label: 'Auditoria', icon: ScrollText },
  { to: '/admin/emails', label: 'E-mails', icon: Mail },
  { to: '/admin/whatsapp', label: 'Comunicado WhatsApp', icon: MessageCircle },
]

export default function AdminLayout() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Administração</h1>
        <p className="mt-1 text-sm text-muted">
          Gerencie usuários, assinaturas e auditoria da plataforma.
        </p>
      </div>

      <nav className="flex flex-wrap gap-1 border-b border-line" role="tablist" aria-label="Seções da administração">
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              role="tab"
              className={({ isActive }) =>
                `-mb-px flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isActive ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
                }`
              }
            >
              <Icon className="size-4" aria-hidden />
              {tab.label}
            </NavLink>
          )
        })}
      </nav>

      <Outlet />
    </div>
  )
}
