import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { formatTime } from '../dashboardData.ts'
import type { IMessageView } from '../../../types/message.ts'

interface TodaySchedulesCardProps {
  items: IMessageView[]
  loading: boolean
}

function scheduleTitle(item: IMessageView): string {
  if (item.productTitle !== null) return item.productTitle
  return item.content.length > 60 ? `${item.content.slice(0, 60)}…` : item.content
}

export default function TodaySchedulesCard({ items, loading }: TodaySchedulesCardProps) {
  const visible = items.slice(0, 5)

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <CalendarClock className="size-4 text-primary" aria-hidden />
            Agendamentos de hoje
          </h2>
          <p className="mt-1 text-xs text-muted">{items.length} programado(s) para hoje</p>
        </div>
        <Link to="/schedules" className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          Ver todos
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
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
          <ul className="mt-4 divide-y divide-line">
            {visible.map((item) => (
              <li key={item.messageId} className="flex items-center gap-3 py-3">
                <span className="min-w-16 rounded-lg bg-primary/10 px-2.5 py-1.5 text-center text-sm font-bold text-primary tabular-nums">
                  {item.scheduledAt ? formatTime(item.scheduledAt) : '—'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{scheduleTitle(item)}</p>
                  <p className="truncate text-xs text-muted">
                    {item.groupIds.length} grupo(s) · {item.accountName}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {items.length > 5 ? (
            <p className="mt-3 text-xs text-muted">+{items.length - 5} agendamento(s) hoje</p>
          ) : null}
        </>
      )}
    </Card>
  )
}
