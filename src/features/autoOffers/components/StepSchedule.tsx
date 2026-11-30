import { Link } from 'react-router-dom'
import { CalendarDays, Clock, Lock } from 'lucide-react'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import { AUTO_OFFER_WEEKDAYS } from '../../../types/autoOffer.ts'
import type { AutoOfferWeekday } from '../../../types/autoOffer.ts'
import { buildIntervalOptions, labelForWeekday, scheduleSummary } from '../helpers.ts'
import CheckIndicator from './CheckIndicator.tsx'

// ============================================================================
// StepSchedule — etapa 2: janela, dias, datas e frequência dos envios.
// ============================================================================

// Piso de 7 dias aplicado pelo servidor: "Desativado"/1/3 dias não existem mais
// como opção (permitiam o mesmo produto em rodadas seguidas — caso 30/11/2026).
const REPEAT_OPTIONS = [
  { value: '7', label: '7 dias' },
  { value: '15', label: '15 dias' },
  { value: '30', label: '30 dias' },
]

interface StepScheduleProps {
  windowStart: string
  onWindowStart: (value: string) => void
  windowEnd: string
  onWindowEnd: (value: string) => void
  minInterval: number
  onMinInterval: (value: number) => void
  maxInterval: number
  onMaxInterval: (value: number) => void
  repeatDays: number
  onRepeatDays: (value: number) => void
  dailyPerGroup: string
  onDailyPerGroup: (value: string) => void
  startDate: string
  onStartDate: (value: string) => void
  endDate: string
  onEndDate: (value: string) => void
  days: AutoOfferWeekday[]
  onDaysChange: (days: AutoOfferWeekday[]) => void
  /**
   * Piso de frequência do PLANO (minutos). Ex.: Plus 30, Prime 15, Ultra 10.
   * O servidor recusa intervalo menor — aqui só mostramos/limitamos na tela.
   */
  minGapMinutes?: number
  /** Teto diário por grupo do plano (0 = sem teto). */
  planDailyPerGroup?: number
}

export default function StepSchedule({
  windowStart,
  onWindowStart,
  windowEnd,
  onWindowEnd,
  minInterval,
  onMinInterval,
  maxInterval,
  onMaxInterval,
  repeatDays,
  onRepeatDays,
  dailyPerGroup,
  onDailyPerGroup,
  startDate,
  onStartDate,
  endDate,
  onEndDate,
  days,
  onDaysChange,
  minGapMinutes = 10,
  planDailyPerGroup = 0,
}: StepScheduleProps) {
  const gap = Math.max(1, Math.round(minGapMinutes))
  // Intervalos abaixo do piso do plano aparecem BLOQUEADOS (não somem).
  const intervalOptions = buildIntervalOptions(gap, [minInterval, maxInterval])
  const lockedOptions = intervalOptions.filter((option) => option.locked)
  const allDays = days.length === AUTO_OFFER_WEEKDAYS.length
  const repeatValue = REPEAT_OPTIONS.some((option) => option.value === String(repeatDays)) ? String(repeatDays) : '7'

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-ink">Programe os envios</h2>
        <p className="text-sm text-muted">Defina os dias, horários e a frequência das ofertas.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <InputField
          label="Horário de início"
          type="time"
          icon={<Clock className="size-4" aria-hidden />}
          value={windowStart}
          onChange={(event) => onWindowStart(event.target.value)}
        />
        <InputField
          label="Horário de término"
          type="time"
          icon={<Clock className="size-4" aria-hidden />}
          value={windowEnd}
          onChange={(event) => onWindowEnd(event.target.value)}
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink">Dias da semana</span>
          <button
            type="button"
            onClick={() => onDaysChange(allDays ? [] : [...AUTO_OFFER_WEEKDAYS])}
            className="text-sm font-medium text-primary"
          >
            {allDays ? 'Limpar' : 'Selecionar todos'}
          </button>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {AUTO_OFFER_WEEKDAYS.map((day) => {
            const active = days.includes(day)
            return (
              <button
                key={day}
                type="button"
                role="checkbox"
                aria-checked={active}
                data-testid={`day:${day}`}
                onClick={() => onDaysChange(active ? days.filter((item) => item !== day) : [...days, day])}
                className={`flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-sm transition-colors sm:justify-start sm:px-3 ${
                  active ? 'border-primary bg-primary/10' : 'border-line-strong bg-surface hover:border-primary/50'
                }`}
              >
                <span className="hidden sm:inline-flex">
                  <CheckIndicator checked={active} />
                </span>
                <span className="min-w-0 truncate">{labelForWeekday(day)}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <InputField label="Começar em" type="date" value={startDate} onChange={(event) => onStartDate(event.target.value)} />
        <InputField label="Término (opcional)" type="date" value={endDate} onChange={(event) => onEndDate(event.target.value)} />
      </div>

      <div>
        <h3 className="text-sm font-semibold text-ink">Frequência dos envios</h3>
        <p className="text-xs text-muted">Varie o intervalo entre as mensagens.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Select
            label="Intervalo mínimo (min)"
            value={String(minInterval)}
            onChange={(value) => {
              const next = Number(value)
              onMinInterval(next)
              if (maxInterval < next) onMaxInterval(next)
            }}
            options={intervalOptions.map((option) => ({
              value: String(option.value),
              label: option.label,
              disabled: option.locked,
              ...(option.hint ? { hint: option.hint } : {}),
              ...(option.locked ? { icon: <Lock className="size-3.5" aria-hidden /> } : {}),
            }))}
          />
          <Select
            label="Intervalo máximo (min)"
            value={String(maxInterval)}
            onChange={(value) => onMaxInterval(Number(value))}
            options={intervalOptions
              .filter((option) => !option.locked && option.value >= minInterval)
              .map((option) => ({ value: String(option.value), label: option.label }))}
          />
          <InputField
            label="Ofertas por dia por grupo (opcional)"
            type="number"
            min={1}
            {...(planDailyPerGroup > 0 ? { max: planDailyPerGroup } : {})}
            hint={
              planDailyPerGroup > 0
                ? `Por grupo e por dia, somando TODAS as suas automações. Seu plano permite até ${planDailyPerGroup} por dia por grupo.`
                : 'Por grupo e por dia, somando todas as suas automações.'
            }
            value={dailyPerGroup}
            onChange={(event) => onDailyPerGroup(event.target.value)}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          Intervalo mínimo de {gap} min por grupo (piso do seu plano). Distribuímos as ofertas ao longo da janela.
        </p>
        {maxInterval > minInterval ? (
          <p className="mt-1 text-xs text-muted">
            Na prática os envios variam entre <strong>{minInterval}</strong> e <strong>{maxInterval}</strong> min. Para
            enviar sempre a cada {minInterval} min, defina o intervalo máximo igual ao mínimo.
          </p>
        ) : null}
        {lockedOptions.length > 0 ? (
          <p className="mt-1 text-xs text-muted">
            Bloqueado no seu plano:{' '}
            {lockedOptions.map((option) => `${option.label}${option.hint ? ` (${option.hint})` : ''}`).join(' · ')}.{' '}
            <Link to="/planos" className="font-semibold text-primary hover:underline">
              Fazer upgrade
            </Link>
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-ink">Evitar ofertas repetidas</p>
          <p className="text-xs text-muted">
            Nenhum produto se repete por pelo menos 7 dias, somando todas as suas automações.
          </p>
        </div>
        <Select
          aria-label="Evitar ofertas repetidas"
          className="sm:w-48"
          value={repeatValue}
          onChange={(value) => onRepeatDays(Number(value))}
          options={REPEAT_OPTIONS}
        />
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-4 py-3 text-sm text-muted">
        <CalendarDays className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0">
          {scheduleSummary({ days, windowStart, windowEnd, minInterval, maxInterval })}
        </span>
      </div>
    </div>
  )
}
