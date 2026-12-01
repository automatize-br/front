import { useQuery } from '@tanstack/react-query'
import { Receipt } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { storeApi } from '../../../services/storeApi.ts'
import { formatDate } from '../../../utils/format.ts'

// ============================================================================
// Minhas compras — compras do usuário (ledger PerfectPay).
// ============================================================================

const STATUS_LABELS: Record<string, string> = {
  active: 'Ativo',
  canceled: 'Cancelado',
  refunded: 'Estornado',
  chargeback: 'Chargeback',
  expired: 'Expirado',
}

export default function PurchasesPage() {
  const { data: purchases, isLoading, isError, refetch } = useQuery({
    queryKey: ['store-purchases'],
    queryFn: storeApi.getPurchases,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <Receipt className="size-6 text-primary" aria-hidden />
          Minhas compras
        </h1>
        <p className="mt-1 text-sm text-muted">Acompanhe suas conexões e serviços adquiridos.</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Receipt}
          title="Não foi possível carregar suas compras"
          description="Houve um erro ao buscar as compras. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : !purchases || purchases.length === 0 ? (
        <EmptyState icon={Receipt} title="Nenhuma compra registrada" description="Suas compras aparecem aqui." />
      ) : (
        <Card className="divide-y divide-line">
          {purchases.map((purchase) => (
            <div key={`${purchase.code}-${purchase.productCode ?? ''}`} className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {purchase.resource?.startsWith('material:')
                    ? 'Material'
                    : purchase.kind === 'extra'
                      ? `Conexão adicional (+${purchase.quantity})`
                      : 'Assinatura'}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {purchase.periodEnd
                    ? `Válido até ${formatDate(purchase.periodEnd)}`
                    : purchase.status === 'active'
                      ? 'Sem validade'
                      : '—'}
                </p>
              </div>
              <Badge variant={purchase.status === 'active' ? 'success' : 'neutral'}>
                {STATUS_LABELS[purchase.status] ?? purchase.status}
              </Badge>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
