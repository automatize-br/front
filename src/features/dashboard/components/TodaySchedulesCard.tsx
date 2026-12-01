import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, CalendarDays, Package } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import { formatTime } from '../dashboardData.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { IMessageView } from '../../../types/message.ts'

interface TodaySchedulesCardProps {
  items: IMessageView[]
  loading: boolean
}

function scheduleTitle(item: IMessageView): string {
  if (item.productTitle !== null) return item.productTitle
  return item.content.length > 60 ? `${item.content.slice(0, 60)}…` : item.content
}

function groupLabel(count: number): string {
  return `${count} ${count === 1 ? 'grupo' : 'grupos'}`
}

function ProductThumb({ item }: { item: IMessageView }) {
  if (item.productImage) {
    return <img src={item.productImage} alt="" className="size-12 shrink-0 rounded-lg bg-hover object-cover" />
  }
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-hover">
      <Package className="size-5 text-muted" aria-hidden />
    </span>
  )
}

export default function TodaySchedulesCard({ items, loading }: TodaySchedulesCardProps) {
  const visible = items.slice(0, 5)
  const destinations = items.reduce((sum, item) => sum + item.groupIds.length, 0)

  return (
    <Card className="flex h-full flex-col p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <CalendarDays className="size-4 text-primary" aria-hidden />
          Agendamentos de hoje
        </h2>
        <p className="mt-1 text-xs text-muted">Produtos programados para hoje</p>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-9 w-32" />
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4 grid flex-1 place-items-center text-center">
          <div className="flex flex-col items-center gap-2">
            <span className="grid size-10 place-items-center rounded-full bg-hover">
              <CalendarClock className="size-5 text-muted" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Nada agendado para hoje</p>
            <p className="text-xs text-muted">Agende ofertas para seus grupos receberem ao longo do dia.</p>
            <Link to="/offers" className="mt-1">
              <Button variant="outline">Enviar ofertas</Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-ink tabular-nums">{items.length}</span>
            <span className="text-sm text-muted">
              {items.length === 1 ? 'agendamento' : 'agendamentos'} · {destinations}{' '}
              {destinations === 1 ? 'destino' : 'destinos'}
            </span>
          </div>

          <ul className="mt-2 divide-y divide-line">
            {visible.map((item) => (
              <li key={item.messageId} className="flex items-center gap-3 py-3">
                <ProductThumb item={item} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{scheduleTitle(item)}</p>
                  <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted">
                    {item.productMarketplace ? (
                      <>
                        <MarketplaceLogo marketplace={item.productMarketplace} className="size-4" />
                        <span className="truncate">
                          {MARKETPLACE_LABELS[item.productMarketplace]} · {groupLabel(item.groupIds.length)}
                        </span>
                      </>
                    ) : (
                      <span className="truncate">
                        {groupLabel(item.groupIds.length)} · {item.accountName}
                      </span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-lg font-semibold text-ink tabular-nums">
                  {item.scheduledAt ? formatTime(item.scheduledAt) : '—'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto flex items-center justify-end gap-3 pt-4">
        {!loading && items.length > 5 ? (
          <p className="mr-auto text-xs text-muted">
            +{items.length - 5} {items.length - 5 === 1 ? 'agendamento' : 'agendamentos'} hoje
          </p>
        ) : null}
        <Link to="/schedules" className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          Ver todos
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </Card>
  )
}
