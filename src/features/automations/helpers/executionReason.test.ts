import { describe, expect, it } from 'vitest'
import type { IAutomationLastExecution } from '../../../types/automation.ts'
import { describeLastExecution, formatRelativeTime } from './executionReason.ts'

const base: IAutomationLastExecution = {
  status: 'SKIPPED',
  errorCode: null,
  errorMessage: null,
  at: new Date().toISOString(),
  scheduledCount: 0,
}

describe('executionReason', () => {
  it('explica o motivo do pulo em linguagem de usuário', () => {
    const limit = describeLastExecution({ ...base, errorCode: 'LIMIT_REACHED' })
    expect(limit?.tone).toBe('danger')
    expect(limit?.title).toBe('Plano sem capacidade de envio')

    const repeat = describeLastExecution({ ...base, errorCode: 'REPEAT_SKIPPED' })
    expect(repeat?.detail).toMatch(/já foram enviadas recentemente/i)

    const plan = describeLastExecution({ ...base, errorCode: 'PLAN_LIMIT_REACHED' })
    expect(plan?.tone).toBe('danger')

    const daily = describeLastExecution({ ...base, errorCode: 'DAILY_OFFER_LIMIT_REACHED' })
    expect(daily?.title).toBe('Cota diária do plano atingida')
    expect(daily?.detail).toMatch(/meia-noite/i)

    const hourly = describeLastExecution({ ...base, errorCode: 'HOURLY_LIMIT_REACHED' })
    expect(hourly?.title).toMatch(/hora/i)

    const windowClosed = describeLastExecution({ ...base, errorCode: 'WINDOW_CLOSED' })
    expect(windowClosed?.title).toMatch(/janela/i)
  })

  it('código desconhecido usa o motivo legível do backend', () => {
    const withMessage = describeLastExecution({ ...base, errorCode: 'ALGO_NOVO', errorMessage: 'Cota do grupo acabou' })
    expect(withMessage?.detail).toBe('Cota do grupo acabou')

    const unknown = describeLastExecution({ ...base, errorCode: 'ALGO_NOVO' })
    expect(unknown?.title).toBe('Execução sem envio')
  })

  it('sucesso mostra quantos envios foram agendados', () => {
    const ok = describeLastExecution({ ...base, status: 'COMPLETED', scheduledCount: 3 })
    expect(ok?.tone).toBe('success')
    expect(ok?.detail).toContain('3 envio(s)')
  })

  it('sem execução devolve null (card não mostra a linha)', () => {
    expect(describeLastExecution(null)).toBeNull()
    expect(describeLastExecution(undefined)).toBeNull()
  })

  it('formata o tempo relativo em pt-BR', () => {
    const now = new Date('2026-11-19T12:00:00.000Z')
    expect(formatRelativeTime('2026-11-19T11:55:00.000Z', now)).toBe('há 5 minutos')
    expect(formatRelativeTime('2026-11-19T10:00:00.000Z', now)).toBe('há 2 horas')
    expect(formatRelativeTime(null, now)).toBe('')
  })
})
