import { Link } from 'react-router-dom'
import { Send } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { formatTime, sendSourceBreakdown } from '../dashboardData.ts'

interface TodaySendsCardProps {
  sendsToday: number
  dailyLimit: number
  bySource: Record<string, number> | undefined
  resetAt: string | null
  loading: boolean
}

export default function TodaySendsCard({ sendsToday, dailyLimit, bySource, resetAt, loading }: TodaySendsCardProps) {
  const breakdown = sendSourceBreakdown(bySource)
  const maxCount = breakdown.reduce((max, item) => Math.max(max, item.count), 0)

  return (
    <Card className="flex h-full flex-col p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <Send className="size-4 text-primary" aria-hidden />
          Envios de hoje
        </h2>
        <p className="mt-1 text-xs text-muted">Por origem do envio</p>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-9 w-24" />
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-ink tabular-nums">{sendsToday}</span>
              <span className="text-sm text-muted">
                {dailyLimit > 0 ? `de ${dailyLimit} no dia` : 'envios'}
              </span>
            </div>
            {resetAt ? <p className="text-xs text-muted">Renova às {formatTime(resetAt)}</p> : null}
          </div>

          {breakdown.length > 0 ? (
            <ul className="mt-5 space-y-3">
              {breakdown.map((item) => (
                <li key={item.key}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-ink">{item.label}</span>
                    <span className="text-sm font-semibold text-ink tabular-nums">{item.count}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-hover">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: `${maxCount > 0 ? (item.count / maxCount) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : sendsToday === 0 ? (
            <div className="mt-5 grid flex-1 place-items-center text-center">
              <div className="flex flex-col items-center gap-2">
                <span className="grid size-10 place-items-center rounded-full bg-hover">
                  <Send className="size-5 text-muted" aria-hidden />
                </span>
                <p className="text-sm font-medium text-ink">Nenhum envio hoje ainda</p>
                <p className="text-xs text-muted">Escolha ofertas e envie para seus grupos.</p>
                <Link to="/webscraping" className="mt-1">
                  <Button variant="outline">Explorar ofertas</Button>
                </Link>
              </div>
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}
