import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { describeCaptureOutcome } from './captureOutcome.ts'
import type { IMonitorCaptureView } from '../../../types/monitorCapture.ts'

function capture(overrides: Partial<IMonitorCaptureView> = {}): IMonitorCaptureView {
  return {
    captureId: 'capture-1',
    groupId: 'group-1',
    groupName: 'Grupo Alpha',
    createdAt: new Date(2026, 10, 18, 10, 0).toISOString(),
    outcome: 'sent',
    reason: null,
    reasonDetail: null,
    textExcerpt: '',
    marketplace: null,
    title: null,
    image: null,
    price: null,
    originalPrice: null,
    autoOfferId: null,
    autoOfferName: null,
    scheduledAt: null,
    sentAt: null,
    ...overrides,
  }
}

describe('describeCaptureOutcome', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('recusa por palavra bloqueada mostra a palavra', () => {
    expect(
      describeCaptureOutcome(
        capture({ outcome: 'refused', reason: 'BLOCKED_KEYWORD', reasonDetail: 'usado' }),
      ),
    ).toEqual({
      label: 'Recusada',
      tone: 'danger',
      detail: 'Tem a palavra bloqueada "usado"',
    })
  })

  it('loja fora do filtro mostra o nome da loja', () => {
    expect(
      describeCaptureOutcome(
        capture({ outcome: 'refused', reason: 'MARKETPLACE_NOT_ALLOWED', reasonDetail: 'amazon' }),
      ),
    ).toEqual({
      label: 'Recusada',
      tone: 'danger',
      detail: 'Loja fora do filtro: Amazon não está marcada',
    })
  })

  it('oferta enviada mostra quando e por qual automação', () => {
    expect(
      describeCaptureOutcome(
        capture({
          outcome: 'sent',
          sentAt: new Date(2026, 10, 12, 18, 0).toISOString(),
          autoOfferName: 'Ofertas da manhã',
        }),
      ),
    ).toEqual({
      label: 'Enviada',
      tone: 'success',
      detail: '12/11, 18:00 por Ofertas da manhã',
    })
  })
})
