import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Gauge } from 'lucide-react'

import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'

// ============================================================================
// Uso do proxy de coleta (ADMIN) — consumo (GB/req) por dia e por plataforma.
// ============================================================================

const PERIODS = [7, 30, 90] as const

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

export default function AdminScrapeProxyUsagePage() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'scrape-proxy', days],
    queryFn: () => adminApi.scrapeProxyUsage(days),
  })
  const { data: decodo } = useQuery({
    queryKey: ['admin', 'scrape-proxy', 'decodo', days],
    queryFn: () => adminApi.scrapeProxyDecodo(days),
  })

  const totalGb = ((data?.totals.bytes ?? 0) / 1024 ** 3).toFixed(3)

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Uso do proxy de coleta</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-muted">
            Consumo medido quando a coleta passa pelo proxy. Residencial costuma ser cobrado por GB.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {PERIODS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setDays(option)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                days === option ? 'bg-primary text-white' : 'bg-hover text-ink hover:bg-line'
              }`}
            >
              {option} dias
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs text-muted">Total no período</p>
          <p className="mt-1 text-2xl font-bold text-ink">{totalGb} GB</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Requisições via proxy</p>
          <p className="mt-1 text-2xl font-bold text-ink">{data?.totals.requests ?? 0}</p>
        </Card>
      </div>

      <Card className="p-4">
        <p className="text-sm font-bold text-ink">Decodo (uso real)</p>
        {decodo ? (
          <>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted">Requisições</p>
                <p className="text-xl font-bold text-ink">{decodo.totals.requests}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Tráfego</p>
                <p className="text-xl font-bold text-ink">{formatBytes(decodo.totals.bytes)}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Gasto estimado</p>
                <p className="text-xl font-bold text-ink">US$ {decodo.totals.spendUsd.toFixed(3)}</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Fonte: Decodo Public API · estimativa a US$ {decodo.ratePerGb.toFixed(2)}/GB.
            </p>
          </>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Não configurado. Gere uma Public API Key (Dashboard → Settings → API Keys) e defina
            {' '}<code>DECODO_PUBLIC_API_KEY</code>.
          </p>
        )}
      </Card>

      {isLoading ? (
        <Card className="space-y-2 p-4">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </Card>
      ) : isError ? (
        <Card className="p-4">
          <EmptyState icon={Gauge} title="Não foi possível carregar o uso" description="Tente novamente em instantes." />
        </Card>
      ) : !data || data.days.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon={Gauge}
            title="Sem consumo no período"
            description="Nada passou pelo proxy ainda (ou o proxy não está configurado)."
          />
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <p className="mb-3 text-sm font-bold text-ink">Por dia</p>
            <Table>
              <thead className={tableHeadClass}>
                <tr>
                  <th className="py-2 pr-4 text-left">Dia</th>
                  <th className="py-2 pr-4 text-left">Consumo</th>
                  <th className="py-2 pr-4 text-left">Requisições</th>
                </tr>
              </thead>
              <tbody>
                {[...data.days].reverse().map((day) => (
                  <tr key={day.day} className={tableRowClass}>
                    <td className={`${tableCellClass} font-medium text-ink`}>{day.day}</td>
                    <td className={`${tableCellClass} tabular-nums text-ink`}>{formatBytes(day.bytes)}</td>
                    <td className={`${tableCellClass} tabular-nums text-muted`}>{day.requests}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>

          <Card className="p-4">
            <p className="mb-3 text-sm font-bold text-ink">Por plataforma</p>
            <Table>
              <thead className={tableHeadClass}>
                <tr>
                  <th className="py-2 pr-4 text-left">Plataforma</th>
                  <th className="py-2 pr-4 text-left">Consumo</th>
                  <th className="py-2 pr-4 text-left">Requisições</th>
                </tr>
              </thead>
              <tbody>
                {data.marketplaces.map((row) => (
                  <tr key={row.marketplace} className={tableRowClass}>
                    <td className={`${tableCellClass} font-medium text-ink`}>
                      {MARKETPLACE_LABELS[row.marketplace as Marketplace] ?? row.marketplace}
                    </td>
                    <td className={`${tableCellClass} tabular-nums text-ink`}>{formatBytes(row.bytes)}</td>
                    <td className={`${tableCellClass} tabular-nums text-muted`}>{row.requests}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </div>
  )
}
