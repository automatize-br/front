import { Link } from 'react-router-dom'
import { BarChart3, Send, Store } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import { formatTime, platformBars } from '../dashboardData.ts'
import type { ISendsToday } from '../../../types/metrics.ts'

interface SendsByPlatformCardProps {
  data: ISendsToday | undefined
  resetAt: string | null
  loading: boolean
}

export default function SendsByPlatformCard({ data, resetAt, loading }: SendsByPlatformCardProps) {
  const bars = platformBars(data)
  const total = data?.total ?? 0
  const platforms = data?.byMarketplace.length ?? 0
  const maxCount = bars.reduce((max, bar) => Math.max(max, bar.count), 0)

  const label = bars.map((bar) => `${bar.label} ${bar.count}`).join(', ')

  return (
    <Card className="flex h-full flex-col p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <BarChart3 className="size-4 text-primary" aria-hidden />
          Envios por plataforma
        </h2>
        <p className="mt-1 text-xs text-muted">Distribuição dos envios de hoje</p>
      </div>

      {loading ? (
        <div className="mt-4 space-y-4">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : total === 0 ? (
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
      ) : (
        <>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-ink tabular-nums">{total}</span>
            <span className="text-sm text-muted">
              {total === 1 ? 'envio' : 'envios'} · {platforms} {platforms === 1 ? 'plataforma' : 'plataformas'}
            </span>
          </div>

          <div className="mt-6 flex flex-1 flex-col" role="img" aria-label={`Envios por plataforma: ${label}`}>
            <div className="relative min-h-48 flex-1">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="border-t border-dashed border-line" />
                ))}
              </div>
              <div className="relative flex h-full items-end justify-around gap-3">
                {bars.map((bar, index) => (
                  <div key={bar.key} className="flex h-full min-w-0 max-w-20 flex-1 flex-col items-center">
                    <div
                      aria-hidden
                      style={{ flexGrow: maxCount - bar.count, flexBasis: 0 }}
                    />
                    <span className="mb-1 text-xs font-semibold text-ink tabular-nums">{bar.count}</span>
                    <div
                      className={`w-full rounded-t-md ${
                        bar.key !== 'others' && index === 0
                          ? 'bg-primary'
                          : bar.key !== 'others' && index === 1
                            ? 'bg-pink-300'
                            : 'bg-muted/50'
                      }`}
                      style={{ flexGrow: bar.count, flexBasis: 0, minHeight: '4%' }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex justify-around gap-3">
              {bars.map((bar) => (
                <div key={bar.key} className="flex min-w-0 max-w-20 flex-1 flex-col items-center gap-1">
                  {bar.marketplace ? (
                    <MarketplaceLogo marketplace={bar.marketplace} className="size-6" />
                  ) : (
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-hover">
                      <Store className="size-3.5 text-muted" aria-hidden />
                    </span>
                  )}
                  <span className="w-full truncate text-center text-xs text-muted">{bar.label}</span>
                </div>
              ))}
            </div>
          </div>

          {resetAt ? <p className="mt-auto pt-4 text-xs text-muted">Renova às {formatTime(resetAt)}</p> : null}
        </>
      )}
    </Card>
  )
}
