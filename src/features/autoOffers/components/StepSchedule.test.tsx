import { describe, it, expect } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { renderView } from '../../../test/render.tsx'
import StepSchedule from './StepSchedule.tsx'
import type { AutoOfferWeekday } from '../../../types/autoOffer.ts'

const PROPS = {
  windowStart: '19:00',
  onWindowStart: () => undefined,
  windowEnd: '23:00',
  onWindowEnd: () => undefined,
  minInterval: 20,
  onMinInterval: () => undefined,
  maxInterval: 40,
  onMaxInterval: () => undefined,
  repeatDays: 7,
  onRepeatDays: () => undefined,
  dailyPerGroup: '',
  onDailyPerGroup: () => undefined,
  startDate: '',
  onStartDate: () => undefined,
  endDate: '',
  onEndDate: () => undefined,
  days: ['mon', 'tue'] as AutoOfferWeekday[],
  onDaysChange: () => undefined,
  minGapMinutes: 10,
  planDailyPerGroup: 0,
}

describe('autoOffers — StepSchedule', () => {
  it('o intervalo máximo de uma automação salva aparece selecionado mesmo fora da lista padrão', async () => {
    // Com os presets novos (2/5), o piso 10 deixa opções bloqueadas → o card
    // de upgrade com <Link> aparece; precisa do Router.
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <StepSchedule {...PROPS} />
      </MemoryRouter>,
    )
    const trigger = container.querySelector('button[aria-label="Intervalo máximo (min)"]')
    expect(trigger?.textContent).toContain('40 min')
    await unmount()
  })

  it('intervalo < 5 min mostra aviso de volume/risco e exige confirmação', async () => {
    const { container, unmount } = await renderView(
      <MemoryRouter>
        <StepSchedule
          {...PROPS}
          minInterval={2}
          maxInterval={5}
          minGapMinutes={2}
          planPerHour={90}
          planDailyPerGroup={720}
          shortIntervalAck={false}
          onShortIntervalAck={() => undefined}
        />
      </MemoryRouter>,
    )
    const alert = container.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('Intervalo curto')
    expect(alert?.textContent).toContain('90 envios/h')
    expect(alert?.textContent).toContain('bloqueio do WhatsApp')
    expect(alert?.querySelector('input[type="checkbox"]')).not.toBeNull()
    await unmount()
  })
})
