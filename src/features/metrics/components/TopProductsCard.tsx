import { Package } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import { formatCurrencyCents } from '../metricsData.ts'
import type { IMetricsTopProduct } from '../../../types/metrics.ts'

export default function TopProductsCard({ products }: { products: IMetricsTopProduct[] }) {
  const visible = products.slice(0, 5)

  return (
    <Card className="flex h-full flex-col p-5">
      <h3 className="text-sm font-semibold text-ink">Produtos que mais venderam</h3>
      {visible.length === 0 ? (
        <div className="grid flex-1 place-items-center py-10 text-center">
          <p className="text-sm text-muted">Nenhum pedido no período.</p>
        </div>
      ) : (
        <ol className="mt-2 divide-y divide-line">
          {visible.map((product, index) => (
            <li key={`${product.itemName}-${index}`} className="flex items-center gap-3 py-3">
              <span className="w-4 shrink-0 text-xs font-semibold text-muted tabular-nums">{index + 1}</span>
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt=""
                  className="size-10 shrink-0 rounded-lg bg-hover object-cover"
                />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-hover">
                  <Package className="size-4 text-muted" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{product.itemName}</p>
                <p className="text-xs text-muted">
                  {product.orders.toLocaleString('pt-BR')} {product.orders === 1 ? 'pedido' : 'pedidos'}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-ink tabular-nums">
                {formatCurrencyCents(product.commissionCents)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
