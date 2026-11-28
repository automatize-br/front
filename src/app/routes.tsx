import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute, GuestRoute, ProtectedRoute } from '../components/RouteGuards.tsx'
import PlanFeatureGate from '../components/PlanFeatureGate.tsx'
import AuthLayout from '../layouts/AuthLayout.tsx'
import DashboardLayout from '../layouts/DashboardLayout.tsx'
import AdminLayout from '../features/admin/AdminLayout.tsx'

// Code-splitting por rota: cada página vira um chunk sob demanda, reduzindo o
// bundle inicial (antes: um único chunk de ~740 kB).
const LoginPage = lazy(() => import('../features/authentication/pages/LoginPage.tsx'))
const RegisterPage = lazy(() => import('../features/authentication/pages/RegisterPage.tsx'))
const ForgotPasswordPage = lazy(() => import('../features/authentication/pages/ForgotPasswordPage.tsx'))
const ResetPasswordPage = lazy(() => import('../features/authentication/pages/ResetPasswordPage.tsx'))
const ConfirmEmailPage = lazy(() => import('../features/authentication/pages/ConfirmEmailPage.tsx'))
const DashboardPage = lazy(() => import('../features/dashboard/pages/DashboardPage.tsx'))
const AccountPage = lazy(() => import('../features/account/pages/AccountPage.tsx'))
const SettingsHubPage = lazy(() => import('../features/settings/pages/SettingsHubPage.tsx'))
const PlatformsPage = lazy(() => import('../features/settings/pages/PlatformsPage.tsx'))
const SocialPage = lazy(() => import('../features/social/pages/SocialPage.tsx'))
const EngagementPage = lazy(() => import('../features/engagement/pages/EngagementPage.tsx'))
const PrivacyPolicyPage = lazy(() => import('../features/legal/PrivacyPolicyPage.tsx'))
const TermsPage = lazy(() => import('../features/legal/TermsPage.tsx'))
const DataDeletionPage = lazy(() => import('../features/legal/DataDeletionPage.tsx'))
const AutomaticDispatchPage = lazy(() => import('../features/settings/pages/AutomaticDispatchPage.tsx'))
const AutomationGroupPage = lazy(() => import('../features/settings/pages/AutomationGroupPage.tsx'))
const SubscriptionPage = lazy(() => import('../features/subscription/pages/SubscriptionPage.tsx'))
const UpgradePage = lazy(() => import('../features/subscription/pages/UpgradePage.tsx'))
const StorePage = lazy(() => import('../features/store/pages/StorePage.tsx'))
const TutorialsPage = lazy(() => import('../features/tutorials/pages/TutorialsPage.tsx'))
const ShowcasesPage = lazy(() => import('../features/showcases/pages/ShowcasesPage.tsx'))
const MetricsPage = lazy(() => import('../features/metrics/pages/MetricsPage.tsx'))
const MemberAnalysisPage = lazy(() => import('../features/memberAnalysis/pages/MemberAnalysisPage.tsx'))
const AutomationsPage = lazy(() => import('../features/automations/pages/AutomationsPage.tsx'))
const ReferralPage = lazy(() => import('../features/referral/pages/ReferralPage.tsx'))
const PurchasesPage = lazy(() => import('../features/store/pages/PurchasesPage.tsx'))
const LinkConversionPage = lazy(() => import('../features/link-conversion/pages/LinkConversionPage.tsx'))
const LinkShortenerPage = lazy(() => import('../features/link-conversion/pages/LinkShortenerPage.tsx'))
const ShortLinksPage = lazy(() => import('../features/shortlinks/pages/ShortLinksPage.tsx'))
const VideoDownloadPage = lazy(() => import('../features/videoDownload/pages/VideoDownloadPage.tsx'))
const ProductsPage = lazy(() => import('../features/products/pages/ProductsPage.tsx'))
const DestaquesPage = lazy(() => import('../features/products/pages/DestaquesPage.tsx'))
const WebScrappingPage = lazy(() => import('../features/products/pages/WebScrappingPage.tsx'))
const OffersPage = lazy(() => import('../features/offers/pages/OffersPage.tsx'))
const AutoOffersPage = lazy(() => import('../features/autoOffers/pages/AutoOffersPage.tsx'))
const CouponsPage = lazy(() => import('../features/coupons/pages/CouponsPage.tsx'))
const SegmentsPage = lazy(() => import('../features/segments/pages/SegmentsPage.tsx'))
const WhatsAppPage = lazy(() => import('../features/whatsapp/pages/WhatsAppPage.tsx'))
const SendingGroupsPage = lazy(() => import('../features/groups/pages/SendingGroupsPage.tsx'))
const MonitoringGroupsPage = lazy(() => import('../features/groups/pages/MonitoringGroupsPage.tsx'))
const TemplatesPage = lazy(() => import('../features/templates/pages/TemplatesPage.tsx'))
const MessagesPage = lazy(() => import('../features/messages/pages/MessagesPage.tsx'))
const PollsPage = lazy(() => import('../features/polls/pages/PollsPage.tsx'))
const SchedulesPage = lazy(() => import('../features/schedules/pages/SchedulesPage.tsx'))
const AdminUsersPage = lazy(() => import('../features/admin/pages/AdminUsersPage.tsx'))
const AdminCatalogPage = lazy(() => import('../features/admin/pages/AdminCatalogPage.tsx'))
const AdminPlansPage = lazy(() => import('../features/admin/pages/AdminPlansPage.tsx'))
const AdminSendMonitoringPage = lazy(() => import('../features/admin/pages/AdminSendMonitoringPage.tsx'))
const AdminStoreProductsPage = lazy(() => import('../features/admin/pages/AdminStoreProductsPage.tsx'))
const AdminScrapeRoutesPage = lazy(() => import('../features/admin/pages/AdminScrapeRoutesPage.tsx'))
const AdminExtractorServicesPage = lazy(() => import('../features/admin/pages/AdminExtractorServicesPage.tsx'))
const AdminPriceMonitorPage = lazy(() => import('../features/admin/pages/AdminPriceMonitorPage.tsx'))
const AdminScrapeProxyUsagePage = lazy(() => import('../features/admin/pages/AdminScrapeProxyUsagePage.tsx'))
const AdminPlaceholderPage = lazy(() => import('../features/admin/pages/AdminPlaceholderPage.tsx'))
const AdminCheckoutLinksPage = lazy(() => import('../features/admin/pages/AdminCheckoutLinksPage.tsx'))
const AdminPlanCheckoutsPage = lazy(() => import('../features/admin/pages/AdminPlanCheckoutsPage.tsx'))
const AdminCaktoEventsPage = lazy(() => import('../features/admin/pages/AdminCaktoEventsPage.tsx'))
const AdminLogsPage = lazy(() => import('../features/admin/pages/AdminLogsPage.tsx'))
const AdminSendEmailPage = lazy(() => import('../features/admin/pages/AdminSendEmailPage.tsx'))
const WhatsAppBroadcastPage = lazy(() => import('../features/admin/pages/WhatsAppBroadcastPage.tsx'))
const ForcePasswordChangePage = lazy(() => import('../features/authentication/pages/ForcePasswordChangePage.tsx'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.tsx'))
const LinkNotFoundPage = lazy(() => import('../pages/LinkNotFoundPage.tsx'))

function PageFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <span
        className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        role="status"
        aria-label="Carregando"
      />
    </div>
  )
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Público (redireciona para /dashboard se autenticado) */}
        <Route element={<GuestRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/confirmar-email" element={<ConfirmEmailPage />} />
          </Route>
        </Route>

        {/* Público — páginas legais (Meta App Review / LGPD) */}
        <Route path="/privacidade" element={<PrivacyPolicyPage />} />
        <Route path="/termos" element={<TermsPage />} />
        <Route path="/exclusao-de-dados" element={<DataDeletionPage />} />

        {/* Protegido (redireciona para /login sem sessão) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/trocar-senha" element={<ForcePasswordChangePage />} />
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/settings" element={<SettingsHubPage />} />
            <Route path="/settings/platforms" element={<PlatformsPage />} />
            <Route path="/social" element={<SocialPage />} />
            <Route path="/engajamento" element={<EngagementPage />} />
            <Route path="/settings/templates" element={<TemplatesPage />} />
            <Route path="/settings/automatic-dispatch" element={<AutomaticDispatchPage />} />
            <Route path="/settings/automation-group" element={<AutomationGroupPage />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            {/* Destino de todo CTA de recurso bloqueado (antes caía em 404) */}
            <Route path="/planos" element={<UpgradePage />} />
            <Route path="/store" element={<StorePage />} />
            <Route path="/tutoriais" element={<TutorialsPage />} />
            <Route path="/showcases" element={<ShowcasesPage />} />
            <Route path="/metrics" element={<PlanFeatureGate feature="metrics" title="Métricas Shopee"><MetricsPage /></PlanFeatureGate>} />
            <Route path="/member-analysis" element={<PlanFeatureGate feature="memberAnalytics" title="Análise de membros"><MemberAnalysisPage /></PlanFeatureGate>} />
            <Route path="/automations" element={<AutomationsPage />} />
            <Route path="/referral" element={<ReferralPage />} />
            <Route path="/minhas-compras" element={<PurchasesPage />} />
            <Route path="/link-conversion" element={<LinkConversionPage />} />
            <Route path="/link-shortener" element={<LinkShortenerPage />} />
            <Route path="/shortlinks" element={<ShortLinksPage />} />
            <Route path="/video-download" element={<VideoDownloadPage />} />
            <Route path="/destaques" element={<DestaquesPage />} />
            <Route path="/webscraping" element={<WebScrappingPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/offers/automatic" element={<AutoOffersPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/segments" element={<SegmentsPage />} />
            <Route path="/whatsapp" element={<WhatsAppPage />} />
            <Route path="/sending-groups" element={<SendingGroupsPage />} />
            <Route
              path="/monitoring-groups"
              element={
                <PlanFeatureGate
                  feature="copyOffer"
                  title="Copiador de Ofertas"
                  description="O Copiador de Ofertas está disponível a partir do plano Prime. Faça upgrade para capturar ofertas dos seus grupos e reenviá-las automaticamente."
                >
                  <MonitoringGroupsPage />
                </PlanFeatureGate>
              }
            />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/polls" element={<PlanFeatureGate feature="polls" title="Enquetes"><PollsPage /></PlanFeatureGate>} />
            <Route path="/schedules" element={<SchedulesPage />} />

            {/* Administração (só admin) — abas como rotas aninhadas */}
            <Route path="/admin" element={<AdminRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/usuarios" replace />} />
                <Route path="usuarios" element={<AdminUsersPage />} />
                <Route path="planos" element={<AdminPlansPage />} />
                <Route path="envios" element={<AdminSendMonitoringPage />} />
                <Route path="produtos" element={<AdminStoreProductsPage />} />
                <Route path="catalogo" element={<AdminCatalogPage />} />
                <Route path="rotas-coleta" element={<AdminScrapeRoutesPage />} />
                <Route path="servicos-extracao" element={<AdminExtractorServicesPage />} />
                <Route path="monitor-precos" element={<AdminPriceMonitorPage />} />
                <Route path="uso-proxy" element={<AdminScrapeProxyUsagePage />} />
                <Route path="checkout-links" element={<AdminCheckoutLinksPage />} />
                <Route path="plan-checkouts" element={<AdminPlanCheckoutsPage />} />
                <Route path="cakto-events" element={<AdminCaktoEventsPage />} />
                <Route path="assinaturas" element={<AdminPlaceholderPage title="Assinaturas" />} />
                <Route path="auditoria" element={<AdminLogsPage />} />
                <Route path="emails" element={<AdminSendEmailPage />} />
                <Route path="whatsapp" element={<WhatsAppBroadcastPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="/link-nao-encontrado" element={<LinkNotFoundPage />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
