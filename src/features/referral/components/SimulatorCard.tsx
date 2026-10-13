import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import { formatBRL } from '../../../utils/format.ts'
import Panel from './Panel.tsx'
import { REFERRAL_CONFIG } from '../referralConfig.ts'

export default function SimulatorCard() {
  const [sales, setSales] = useState(100)
  const perSaleCents = Math.round(
    (REFERRAL_CONFIG.exampleProductPriceCents * REFERRAL_CONFIG.standardCommissionPercent) / 100,
  )
  const totalCents = sales * perSaleCents
  const clamp = (value: number): number => Math.max(0, Math.min(1000, Math.round(value) || 0))

  return (
    <Panel className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold leading-snug text-ink sm:text-xl">Veja quanto você pode ganhar</h2>
        <span className="shrink-0 rounded-full border border-line px-3 py-1 text-[11px] font-semibold text-muted">
          Simulação
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl border border-line bg-canvas/60 p-3 sm:p-4">
          <p className="text-[11px] text-muted sm:text-xs">Preço do produto</p>
          <p className="mt-1.5 whitespace-nowrap text-sm font-bold tabular-nums text-ink sm:text-lg">
            {formatBRL(REFERRAL_CONFIG.exampleProductPriceCents)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-canvas/60 p-3 sm:p-4">
          <p className="text-[11px] text-muted sm:text-xs">Sua comissão</p>
          <p className="mt-1.5 text-sm font-bold tabular-nums text-ink sm:text-lg">
            {REFERRAL_CONFIG.standardCommissionPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 sm:p-4">
          <p className="text-[11px] text-primary/80 sm:text-xs">Por venda</p>
          <p className="mt-1.5 whitespace-nowrap text-sm font-bold tabular-nums text-primary sm:text-lg">
            {formatBRL(perSaleCents)}
          </p>
        </div>
      </div>

      <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <label htmlFor="sim-vendas" className="text-xs font-medium text-muted">
            Vendas no mês
          </label>
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="outline"
              className="size-10 shrink-0 px-0"
              aria-label="Diminuir"
              onClick={() => setSales(clamp(sales - 1))}
            >
              <Minus className="size-4" aria-hidden />
            </Button>
            <input
              id="sim-vendas"
              type="number"
              min={0}
              max={1000}
              step={1}
              value={sales}
              onChange={(event) => setSales(clamp(Number(event.target.value)))}
              className="h-10 w-20 rounded-lg border border-line bg-canvas/60 text-center text-base font-semibold tabular-nums text-ink outline-none focus:ring-2 focus:ring-primary"
            />
            <Button
              variant="outline"
              className="size-10 shrink-0 px-0"
              aria-label="Aumentar"
              onClick={() => setSales(clamp(sales + 1))}
            >
              <Plus className="size-4" aria-hidden />
            </Button>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            step={1}
            value={sales}
            aria-label="Vendas no mês"
            onChange={(event) => setSales(clamp(Number(event.target.value)))}
            className="mt-4 w-full accent-primary"
          />
        </div>
        <div className="min-w-0 sm:border-l sm:border-line sm:pl-5 sm:text-left">
          <p className="whitespace-nowrap text-2xl font-bold tabular-nums text-ink sm:text-3xl">{formatBRL(totalCents)}</p>
          <p className="mt-1 text-xs text-muted">
            em comissões com {sales} {sales === 1 ? 'venda' : 'vendas'}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-muted">
        Exemplo ilustrativo: {sales} × {formatBRL(perSaleCents)}. Não representa ganhos garantidos.
      </p>
    </Panel>
  )
}
