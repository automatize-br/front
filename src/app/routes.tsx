import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestRoute, ProtectedRoute } from '../components/RouteGuards.tsx'
import AuthLayout from '../layouts/AuthLayout.tsx'
import DashboardLayout from '../layouts/DashboardLayout.tsx'
import LoginPage from '../features/authentication/pages/LoginPage.tsx'
import RegisterPage from '../features/authentication/pages/RegisterPage.tsx'
import ForgotPasswordPage from '../features/authentication/pages/ForgotPasswordPage.tsx'
import ResetPasswordPage from '../features/authentication/pages/ResetPasswordPage.tsx'
import DashboardPage from '../features/dashboard/pages/DashboardPage.tsx'
import AccountPage from '../features/account/pages/AccountPage.tsx'
import SettingsHubPage from '../features/settings/pages/SettingsHubPage.tsx'
import PlatformsPage from '../features/settings/pages/PlatformsPage.tsx'
import AutomaticDispatchPage from '../features/settings/pages/AutomaticDispatchPage.tsx'
import AutomationGroupPage from '../features/settings/pages/AutomationGroupPage.tsx'
import AiSettingsPage from '../features/settings/pages/AiSettingsPage.tsx'
import SubscriptionPage from '../features/subscription/pages/SubscriptionPage.tsx'
import StorePage from '../features/store/pages/StorePage.tsx'
import ShowcasesPage from '../features/showcases/pages/ShowcasesPage.tsx'
import MetricsPage from '../features/metrics/pages/MetricsPage.tsx'
import AutomationsPage from '../features/automations/pages/AutomationsPage.tsx'
import DocumentationPage from '../features/documentation/pages/DocumentationPage.tsx'
import ReferralPage from '../features/referral/pages/ReferralPage.tsx'
import PurchasesPage from '../features/store/pages/PurchasesPage.tsx'
import LinkConversionPage from '../features/link-conversion/pages/LinkConversionPage.tsx'
import ProductsPage from '../features/products/pages/ProductsPage.tsx'
import OffersPage from '../features/offers/pages/OffersPage.tsx'
import AutomaticOffersPage from '../features/offers/pages/AutomaticOffersPage.tsx'
import SegmentsPage from '../features/segments/pages/SegmentsPage.tsx'
import WhatsAppPage from '../features/whatsapp/pages/WhatsAppPage.tsx'
import SendingGroupsPage from '../features/groups/pages/SendingGroupsPage.tsx'
import MonitoringGroupsPage from '../features/groups/pages/MonitoringGroupsPage.tsx'
import TemplatesPage from '../features/templates/pages/TemplatesPage.tsx'
import MessagesPage from '../features/messages/pages/MessagesPage.tsx'
import SchedulesPage from '../features/schedules/pages/SchedulesPage.tsx'
import NotFoundPage from '../pages/NotFoundPage.tsx'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Público (redireciona para /dashboard se autenticado) */}
      <Route element={<GuestRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      {/* Protegido (redireciona para /login sem sessão) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/settings" element={<SettingsHubPage />} />
          <Route path="/settings/platforms" element={<PlatformsPage />} />
          <Route path="/settings/templates" element={<TemplatesPage />} />
          <Route path="/settings/automatic-dispatch" element={<AutomaticDispatchPage />} />
          <Route path="/settings/automation-group" element={<AutomationGroupPage />} />
          <Route path="/settings/ai" element={<AiSettingsPage />} />
          <Route path="/subscription" element={<SubscriptionPage />} />
          <Route path="/store" element={<StorePage />} />
          <Route path="/showcases" element={<ShowcasesPage />} />
          <Route path="/metrics" element={<MetricsPage />} />
          <Route path="/automations" element={<AutomationsPage />} />
          <Route path="/documentation" element={<DocumentationPage />} />
          <Route path="/referral" element={<ReferralPage />} />
          <Route path="/minhas-compras" element={<PurchasesPage />} />
          <Route path="/link-conversion" element={<LinkConversionPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/offers/automatic" element={<AutomaticOffersPage />} />
          <Route path="/segments" element={<SegmentsPage />} />
          <Route path="/whatsapp" element={<WhatsAppPage />} />
          <Route path="/sending-groups" element={<SendingGroupsPage />} />
          <Route path="/monitoring-groups" element={<MonitoringGroupsPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/schedules" element={<SchedulesPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
