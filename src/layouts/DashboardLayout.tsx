import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Outlet } from 'react-router-dom'
import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  BookmarkCheck,
  CalendarClock,
  Download,
  FileText,
  Gem,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Lock,
  Link2,
  ListChecks,
  Menu,
  MessageCircle,
  PackageSearch,
  Radio,
  Moon,
  Scissors,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  TicketPercent,
  Users,
  UsersRound,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuthenticationStore } from '../stores/authenticationStore.ts'
import Logo from '../components/Logo.tsx'
import { PLAN_LABELS } from '../types/plan.ts'
import UserMenu from '../components/UserMenu.tsx'
import NotificationBell from '../components/NotificationBell.tsx'
import VerifyEmailBanner from '../features/authentication/components/VerifyEmailBanner.tsx'
import { useTheme } from '../hooks/useTheme.ts'
import { planApi } from '../services/planApi.ts'
import { socialApi } from '../services/socialApi.ts'
import { engagementApi } from '../services/engagementApi.ts'
import UpgradeModal from '../features/subscription/components/UpgradeModal.tsx'

interface NavItem {
  label: string
  icon: LucideIcon
  to: string
  /** Ainda não disponível → renderiza desativado com o selo "EM BREVE". */
  comingSoon?: boolean
  /** Selo "Beta" ao lado do rótulo (letras menores/finas). */
  beta?: boolean
  /** Selo "Add-on" (produto separado, cobrado à parte). */
  addon?: boolean
  /** Item do módulo Redes Sociais: só aparece com a flag/entitlement ativos. */
  social?: boolean
  /** Item do add-on Engajamento: só aparece com a flag/entitlement ativos. */
  engagement?: boolean
  /** Link externo → abre em nova aba (<a target="_blank">) em vez de NavLink. */
  externalUrl?: string
  /** Recurso do plano: quando o plano diz `false`, vira item bloqueado (CTA planos). */
  feature?: 'polls' | 'memberAnalytics' | 'metrics' | 'copyOffer'
  /**
   * Recurso INDISPONÍVEL no plano some do menu (em vez de aparecer com cadeado).
   * Usado no Copiador de Ofertas: o Plus (R$ 14,90) não tem o recurso e o
   * cliente pediu para OCULTAR (não anunciar como bloqueado).
   */
  hideWhenLocked?: boolean
}

const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Visão geral',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
      { label: 'Aulas', icon: GraduationCap, to: '/tutoriais' },
      { label: 'Planos', icon: Gem, to: '/planos' },
      // { label: 'Loja', icon: ShoppingBag, to: '/store' },
    ],
  },
  {
    label: 'Conexões',
    items: [
      { label: 'WhatsApp', icon: Send, to: '/whatsapp' },
      { label: 'Meus grupos', icon: Users, to: '/sending-groups' },
      { label: 'Plataformas', icon: Link2, to: '/settings/platforms' },
    ],
  },
  {
    label: 'Ofertas',
    items: [
      { label: 'Ofertas da Loja', icon: PackageSearch, to: '/destaques' },
      { label: 'Explorar ofertas', icon: Globe, to: '/webscraping' },
      // { label: 'Explorar ofertas', icon: Package, to: '/products' },
      { label: 'Minhas ofertas', icon: BookmarkCheck, to: '/offers' },
      { label: 'Ofertas automáticas', icon: Sparkles, to: '/offers/automatic', beta: true },
      { label: 'Copiador de Ofertas', icon: Radio, to: '/monitoring-groups', feature: 'copyOffer', hideWhenLocked: true },
      { label: 'Cupons', icon: TicketPercent, to: '/coupons' },
    ],
  },
  {
    label: 'Envios',
    items: [
      { label: 'Envio manual', icon: Send, to: '/messages' },
      { label: 'Enquetes', icon: ListChecks, to: '/polls', feature: 'polls' },
      { label: 'Próximos envios', icon: CalendarClock, to: '/schedules' },
    ],
  },
  {
    label: 'Ferramentas',
    items: [
      { label: 'Converter links', icon: Link2, to: '/link-conversion' },
      { label: 'Encurtar links', icon: Scissors, to: '/shortlinks' },
      { label: 'Baixar vídeos', icon: Download, to: '/video-download' },
      { label: 'Templates', icon: FileText, to: '/settings/templates' },
    ],
  },
  {
    label: 'Resultados',
    items: [
      { label: 'Métricas', icon: BarChart3, to: '/metrics', feature: 'metrics' },
      { label: 'Análise de membros', icon: UsersRound, to: '/member-analysis', feature: 'memberAnalytics' },
    ],
  },
]

const SUPPORT_WHATSAPP_URL = 'https://api.whatsapp.com/send/?phone=5571984631170'

const SOCIAL_SECTION: { label: string; items: NavItem[] } = {
  label: 'Redes Sociais',
  items: [{ label: 'Redes Sociais', icon: Share2, to: '/social', addon: true, social: true }],
}

const ENGAGEMENT_SECTION: { label: string; items: NavItem[] } = {
  label: 'Engajamento',
  items: [
    { label: 'Engajamento', icon: Sparkles, to: '/engajamento', addon: true, engagement: true },
  ],
}

const SUPPORT_SECTION: { label: string; items: NavItem[] } = {
  label: 'Suporte',
  items: [
    // { label: 'Indique e Ganhe', icon: Gift, to: '/referral' },
    { label: 'Falar no WhatsApp', icon: MessageCircle, to: SUPPORT_WHATSAPP_URL, externalUrl: SUPPORT_WHATSAPP_URL },
  ],
}

const ADMIN_SECTION: { label: string; items: NavItem[] } = {
  label: 'Administração',
  items: [{ label: 'Painel Admin', icon: ShieldCheck, to: '/admin' }],
}

function NavList({
  variant,
  onNavigate,
  onLockedClick,
}: {
  variant: 'rail' | 'drawer'
  onNavigate?: () => void
  onLockedClick: (item: NavItem) => void
}) {
  const isRail = variant === 'rail'
  const user = useAuthenticationStore((state) => state.user)
  // Recursos do plano (ausente = incluído). Só bloqueia quando o plano diz false.
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  // Redes Sociais: item só aparece se a flag global estiver ligada E o usuário
  // tiver entitlement ativo/trial em pelo menos uma plataforma.
  const { data: socialStatus } = useQuery({
    queryKey: ['social-status'],
    queryFn: socialApi.getStatus,
    retry: false,
    staleTime: 60_000,
  })
  const socialAvailable = Boolean(
    socialStatus?.enabled &&
      socialStatus.platforms.some(
        (platform) =>
          platform.enabled &&
          (socialStatus.entitlementEnforcement === false ||
            platform.entitlementStatus === 'ACTIVE' ||
            platform.entitlementStatus === 'TRIAL'),
      ),
  )
  // Engajamento: add-on SEPARADO. Tem flag/entitlement próprios; não depende
  // do status de Redes Sociais.
  const { data: engagementStatus } = useQuery({
    queryKey: ['engagement-status'],
    queryFn: engagementApi.getStatus,
    retry: false,
    staleTime: 60_000,
  })
  const engagementAvailable = Boolean(
    engagementStatus?.enabled &&
      engagementStatus.platforms.some(
        (platform) =>
          platform.enabled &&
          (engagementStatus.entitlementEnforcement === false ||
            platform.entitlementStatus === 'ACTIVE' ||
            platform.entitlementStatus === 'TRIAL'),
      ),
  )
  const showEngagementSection = Boolean(engagementStatus?.enabled && engagementAvailable)
  const agencyAvailable = Boolean(
    socialStatus?.agency?.enabled &&
      socialStatus.agency.platforms.some((platform) => platform.enabled),
  )
  const showSocialSection = Boolean((socialStatus?.enabled && socialAvailable) || agencyAvailable)
  const isLocked = (item: NavItem) => Boolean(item.feature && planLimits?.features && planLimits.features[item.feature] === false)
  const sections = [...NAV_SECTIONS]
  if (showSocialSection) sections.splice(2, 0, SOCIAL_SECTION)
  if (showEngagementSection) sections.splice(showSocialSection ? 3 : 2, 0, ENGAGEMENT_SECTION)
  sections.push(SUPPORT_SECTION)
  if (user?.level === 'admin') sections.push(ADMIN_SECTION)
  return (
    <nav className="flex-1 overflow-y-auto px-2 py-3">
      {sections.map((section) => (
        <div key={section.label} className="mb-4">
          <p className={`px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-white/40 ${isRail ? 'lg:block' : ''}`}>
            <span className={isRail ? 'hidden lg:inline' : ''}>{section.label}</span>
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon
              // Recurso fora do plano que não deve nem aparecer no menu.
              if (item.hideWhenLocked && item.feature && planLimits?.features?.[item.feature] === false) return null
              // Redes Sociais sem flag/entitlement não aparece (defensivo).
              if (item.social && !showSocialSection) return null
              // Engajamento sem flag/entitlement não aparece (defensivo).
              if (item.engagement && !showEngagementSection) return null
              const rowBase = `flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm ${isRail ? 'justify-center lg:justify-start' : ''}`
              const label = <span className={`flex-1 truncate ${isRail ? 'hidden lg:block' : ''}`}>{item.label}</span>

              if (isLocked(item)) {
                return (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate?.()
                        onLockedClick(item)
                      }}
                      title={`${item.label} — disponível em planos superiores`}
                      className={`${rowBase} w-full text-left text-white/40 transition-colors hover:bg-white/10 hover:text-white/70`}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {label}
                      <Lock className="size-3.5 shrink-0" aria-hidden />
                    </button>
                  </li>
                )
              }

              if (item.comingSoon) {
                return (
                  <li key={item.label}>
                    <div className={`${rowBase} cursor-not-allowed text-white/35`} title={`${item.label} (em breve)`} aria-disabled="true">
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {label}
                      <span className={`rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white/70 ${isRail ? 'hidden lg:inline' : ''}`}>
                        em breve
                      </span>
                    </div>
                  </li>
                )
              }

              if (item.externalUrl) {
                return (
                  <li key={item.label}>
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={onNavigate}
                      title={isRail ? item.label : undefined}
                      className={`${rowBase} font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white`}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {label}
                    </a>
                  </li>
                )
              }

              return (
                <li key={item.label}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/offers'}
                    onClick={onNavigate}
                    title={isRail ? item.label : undefined}
                    className={({ isActive }) =>
                      `${rowBase} transition-colors ${isActive
                        ? 'bg-primary font-semibold text-white shadow-sm'
                        : 'font-medium text-white/75 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {label}
                    {item.beta && (
                      <span className={`shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[8px] font-normal tracking-wide text-white/70 ${isRail ? 'hidden lg:inline' : ''}`}>
                        Beta
                      </span>
                    )}
                    {item.addon && (
                      <span className={`shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[8px] font-normal tracking-wide text-white/70 ${isRail ? 'hidden lg:inline' : ''}`}>
                        Add-on
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export default function DashboardLayout() {
  const user = useAuthenticationStore((state) => state.user)
  const { theme, toggle } = useTheme()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [upgradeItem, setUpgradeItem] = useState<NavItem | null>(null)

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar: completa no desktop (lg+), rail compacto no tablet (md), oculta no mobile */}
      <aside className="hidden w-[72px] shrink-0 flex-col bg-plum md:flex lg:w-64">
        <div className="flex h-14 items-center justify-center border-b border-white/10 px-2 lg:justify-start lg:px-4">
          <Logo variant="white" showWordmark={false} className="lg:hidden" />
          <Logo variant="white" className="hidden lg:flex" />
        </div>
        <NavList variant="rail" onLockedClick={setUpgradeItem} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[min(86vw,300px)] flex-col bg-plum">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <Logo variant="white" />
              <button type="button" aria-label="Fechar menu" onClick={() => setDrawerOpen(false)}>
                <X className="size-5 text-white/70" aria-hidden />
              </button>
            </div>
            <NavList variant="drawer" onNavigate={() => setDrawerOpen(false)} onLockedClick={setUpgradeItem} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 bg-plum px-4">
          <button
            type="button"
            aria-label="Abrir menu"
            className="md:hidden"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5 text-white/80" aria-hidden />
          </button>

          <div className="relative max-w-md flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/50"
              aria-hidden
            />
            <input
              type="search"
              disabled
              placeholder="Buscar na Vupia..."
              className="h-9 w-full cursor-not-allowed rounded-full border border-white/10 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-white/50 sm:pr-14"
            />
            <span className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/70 sm:inline-block">
              Ctrl K
            </span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              aria-label="Alternar tema"
              title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
              className="rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/15"
              onClick={toggle}
            >
              {theme === 'dark' ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
            </button>
            <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white capitalize sm:inline">
              {PLAN_LABELS[user?.level ?? 'none']}
            </span>
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-plum p-2 sm:p-3">
          <div className="min-h-full rounded-2xl bg-canvas lg:rounded-[28px]">
            <div className="mx-auto w-full max-w-[1440px] px-4 pb-8 pt-5 sm:px-6 sm:pt-6">
              <VerifyEmailBanner />
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      <UpgradeModal
        open={upgradeItem !== null}
        onClose={() => setUpgradeItem(null)}
        featureLabel={upgradeItem?.label ?? ''}
        feature={upgradeItem?.feature ?? 'polls'}
      />
    </div>
  )
}
