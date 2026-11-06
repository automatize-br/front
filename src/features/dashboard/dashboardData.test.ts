import { describe, expect, it } from 'vitest'
import { formatTime, sendSourceBreakdown, todaySchedules, usagePercent } from './dashboardData.ts'
import type { IMessageView } from '../../types/message.ts'

function message(id: string, scheduledAt: string | null): IMessageView {
  return {
    messageId: id,
    whatsappAccountId: 'account-1',
    groupIds: ['group-1'],
    groupNames: ['Grupo 1'],
    accountName: 'Conta 1',
    productId: null,
    productTitle: `Produto ${id}`,
    templateId: null,
    content: 'Conteúdo',
    media: [],
    status: 'SCHEDULED',
    scheduledAt,
    timezone: 'America/Sao_Paulo',
    batchId: null,
    dispatched: false,
    dispatchedAt: null,
    sentAt: null,
    failureReason: null,
    summary: { total: 1, sent: 0, failed: 0, pending: 1, cancelled: 0 },
    createdAt: new Date(2026, 4, 15, 8, 0).toISOString(),
  }
}

describe('dashboardData', () => {
  describe('usagePercent', () => {
    it('retorna 0 quando o limite é zero ou negativo', () => {
      expect(usagePercent(5, 0)).toBe(0)
      expect(usagePercent(5, -1)).toBe(0)
    })

    it('calcula a porcentagem arredondada', () => {
      expect(usagePercent(5, 10)).toBe(50)
      expect(usagePercent(1, 3)).toBe(33)
    })

    it('trava em 100 quando passa do limite', () => {
      expect(usagePercent(15, 10)).toBe(100)
    })
  })

  describe('sendSourceBreakdown', () => {
    it('retorna vazio sem dados', () => {
      expect(sendSourceBreakdown(undefined)).toEqual([])
    })

    it('ignora zeros e ordena por quantidade', () => {
      expect(
        sendSourceBreakdown({
          manual: 1,
          scheduled: 0,
          automation: 5,
          webhook: 3,
        }),
      ).toEqual([
        { key: 'automation', label: 'Automações', count: 5 },
        { key: 'webhook', label: 'Integrações', count: 3 },
        { key: 'manual', label: 'Manual', count: 1 },
      ])
    })

    it('usa Outros para chave desconhecida', () => {
      expect(sendSourceBreakdown({ desconhecida: 2 })).toEqual([
        { key: 'desconhecida', label: 'Outros', count: 2 },
      ])
    })
  })

  describe('todaySchedules', () => {
    it('mantém só o dia local de hoje, ordenado por horário', () => {
      const now = new Date(2026, 4, 15, 12, 0)
      const items = [
        message('ontem', new Date(2026, 4, 14, 23, 0).toISOString()),
        message('tarde', new Date(2026, 4, 15, 18, 30).toISOString()),
        message('cedo', new Date(2026, 4, 15, 8, 15).toISOString()),
        message('amanha', new Date(2026, 4, 16, 0, 5).toISOString()),
        message('sem-data', null),
      ]

      expect(todaySchedules(items, now).map((item) => item.messageId)).toEqual(['cedo', 'tarde'])
    })
  })

  describe('formatTime', () => {
    it('formata em HH:mm', () => {
      expect(formatTime(new Date(2026, 4, 15, 9, 5).toISOString())).toBe('09:05')
    })
  })
})
