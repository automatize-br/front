import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Send, Smartphone, Users, Zap } from 'lucide-react'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { authenticationApi } from '../../../services/authenticationApi.ts'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { metricsApi } from '../../../services/metricsApi.ts'
import { scheduleApi } from '../../../services/messageApi.ts'
import { planApi } from '../../../services/planApi.ts'
import OnboardingChecklist from '../../onboarding/components/OnboardingChecklist.tsx'
import StatCard from '../components/StatCard.tsx'
import SendsByPlatformCard from '../components/SendsByPlatformCard.tsx'
import TodaySchedulesCard from '../components/TodaySchedulesCard.tsx'
import { todaySchedules, usagePercent } from '../dashboardData.ts'

export default function DashboardPage() {
  const storedUser = useAuthenticationStore((state) => state.user)

  const { data: me } = useQuery({ queryKey: ['me'], queryFn: authenticationApi.me })
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['metrics-overview'],
    queryFn: metricsApi.getOverview,
  })
  const { data: plan, isLoading: planLoading } = useQuery({
    queryKey: ['plan-limits'],
    queryFn: planApi.getLimits,
  })
  const { data: sendsTodayMetrics, isLoading: sendsTodayLoading } = useQuery({
    queryKey: ['metrics-sends-today'],
    queryFn: metricsApi.getSendsToday,
  })
  const { data: autoOffers, isLoading: autoOffersLoading } = useQuery({
    queryKey: ['auto-offers'],
    queryFn: autoOfferApi.list,
  })
  const { data: schedules, isLoading: schedulesLoading } = useQuery({
    queryKey: ['schedules'],
    queryFn: scheduleApi.list,
  })

  const user = me ?? storedUser
  const firstName = user?.name?.split(' ')[0] ?? '...'

  const connected = metrics?.whatsapp.connected ?? 0
  const whatsappLimit = metrics?.whatsapp.limit ?? 0
  const sendingActive = metrics?.groups.sendingActive ?? 0
  const sendingLimit = metrics?.groups.sendingLimit ?? 0
  const sendsToday = plan?.usage?.sendsToday ?? 0
  const dailyUserTotal = plan?.usage?.dailyUserTotal ?? 0
  const activeCount = autoOffers?.activeCount ?? 0
  const maxActive = autoOffers?.maxActive ?? 0
  const todayItems = useMemo(() => todaySchedules(schedules?.items ?? [], new Date()), [schedules])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Olá, {firstName} 👋</h1>
        <p className="mt-1 text-sm text-muted">Acompanhe seus envios e o uso do seu plano.</p>
      </div>

      <OnboardingChecklist />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricsLoading ? (
          <>
            <Skeleton className="h-[150px] rounded-2xl" />
            <Skeleton className="h-[150px] rounded-2xl" />
          </>
        ) : (
          <>
            <StatCard
              icon={Smartphone}
              label="WhatsApps conectados"
              value={`${connected} de ${whatsappLimit}`}
              caption="Números conectados"
              percent={usagePercent(connected, whatsappLimit)}
              to="/whatsapp"
            />
            <StatCard
              icon={Users}
              label="Grupos de envio"
              value={`${sendingActive} de ${sendingLimit}`}
              caption="Grupos habilitados"
              percent={usagePercent(sendingActive, sendingLimit)}
              to="/sending-groups"
            />
          </>
        )}

        {planLoading ? (
          <Skeleton className="h-[150px] rounded-2xl" />
        ) : (
          <StatCard
            icon={Send}
            label="Envios hoje"
            value={dailyUserTotal > 0 ? `${sendsToday} de ${dailyUserTotal}` : `${sendsToday}`}
            caption="Limite diário do plano"
            percent={dailyUserTotal > 0 ? usagePercent(sendsToday, dailyUserTotal) : null}
            to="/schedules"
          />
        )}

        {autoOffersLoading ? (
          <Skeleton className="h-[150px] rounded-2xl" />
        ) : (
          <StatCard
            icon={Zap}
            label="Ofertas automáticas"
            value={`${activeCount} de ${maxActive}`}
            caption="Automações ativas"
            percent={usagePercent(activeCount, maxActive)}
            to="/offers/automatic"
          />
        )}
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <div className="h-full min-w-0">
          <SendsByPlatformCard
            data={sendsTodayMetrics}
            resetAt={plan?.usage?.resetAt ?? null}
            loading={sendsTodayLoading}
          />
        </div>
        <div className="h-full min-w-0">
          <TodaySchedulesCard items={todayItems} loading={schedulesLoading} />
        </div>
      </div>
    </div>
  )
}
