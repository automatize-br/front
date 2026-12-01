import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Button from '../../../components/ui/Button.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { planApi } from '../../../services/planApi.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import PlanCard, { groupPlansByInterval } from './PlanCard.tsx'

type PlanFeature = 'polls' | 'memberAnalytics' | 'metrics' | 'copyOffer'

const FEATURE_LIMITS: Record<PlanFeature, 'pollsEnabled' | 'memberAnalyticsEnabled' | 'metricsEnabled' | 'copyOfferEnabled'> = {
  polls: 'pollsEnabled',
  memberAnalytics: 'memberAnalyticsEnabled',
  metrics: 'metricsEnabled',
  copyOffer: 'copyOfferEnabled',
}

interface UpgradeModalProps {
  open: boolean
  onClose: () => void
  featureLabel: string
  feature: PlanFeature
}

export default function UpgradeModal({ open, onClose, featureLabel, feature }: UpgradeModalProps) {
  const user = useAuthenticationStore((state) => state.user)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['plans', 'catalog'],
    queryFn: planApi.getPlans,
    staleTime: 60_000,
    enabled: open,
  })

  const currentLevel = user?.level ?? null
  const otherPlans = (data ?? []).filter((plan) => plan.nickname !== currentLevel)
  const unlockingPlans = otherPlans.filter((plan) => plan.limits[FEATURE_LIMITS[feature]] !== false)
  const planGroups = groupPlansByInterval(unlockingPlans.length > 0 ? unlockingPlans : otherPlans)
  const showGroupTitles = planGroups.length > 1

  return (
    <Modal
      open={open}
      title={`${featureLabel} não está no seu plano`}
      description="Escolha um plano que libera este recurso. A liberação é automática após a confirmação do pagamento."
      onClose={onClose}
      className="max-w-5xl"
    >
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-72" />
          ))}
        </div>
      ) : isError ? (
        <>
          <p className="text-sm text-danger">Não foi possível carregar os planos.</p>
          <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </>
      ) : (
        <div className="space-y-5">
          {planGroups.map((group) => (
            <section
              key={group.interval}
              aria-labelledby={showGroupTitles ? `upgrade-plans-${group.interval}-title` : undefined}
            >
              {showGroupTitles ? (
                <h2
                  id={`upgrade-plans-${group.interval}-title`}
                  className="text-sm font-semibold uppercase tracking-wide text-muted"
                >
                  {group.label}
                </h2>
              ) : null}
              <div
                className={`grid grid-cols-1 justify-center gap-4 sm:grid-cols-[repeat(auto-fit,minmax(260px,320px))] ${
                  showGroupTitles ? 'mt-3' : ''
                }`}
              >
                {group.plans.map((plan) => (
                  <PlanCard key={plan.planId} plan={plan} current={plan.nickname === currentLevel} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="mt-4 text-right">
        <Link to="/planos" onClick={onClose} className="text-sm font-semibold text-primary hover:underline">
          Ver todos os planos
        </Link>
      </div>
    </Modal>
  )
}
