import { describe, it, expect } from 'vitest'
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
    const { container, unmount } = await renderView(<StepSchedule {...PROPS} />)
    const trigger = container.querySelector('button[aria-label="Intervalo máximo (min)"]')
    expect(trigger?.textContent).toContain('40 min')
    await unmount()
  })
})
