import { describe, expect, it } from 'vitest'
import { formatTime, platformBars, todaySchedules, usagePercent } from './dashboardData.ts'
import type { IMessageView } from '../../types/message.ts'
import type { ISendsToday } from '../../types/metrics.ts'
import type { Marketplace } from '../../types/marketplace.ts'

function sendsToday(byMarketplace: Array<{ marketplace: Marketplace; count: number }>, other = 0): ISendsToday {
  return {
    day: '2026-05-15',
    total: byMarketplace.reduce((sum, item) => sum + item.count, 0) + other,
    byMarketplace,
    other,
  }
}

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

  describe('platformBars', () => {
    it('retorna vazio sem dados', () => {
      expect(platformBars(undefined)).toEqual([])
      expect(platformBars(sendsToday([]))).toEqual([])
    })

    it('mantém os marketplaces na ordem recebida', () => {
      const data = sendsToday([
        { marketplace: 'shopee', count: 12 },
        { marketplace: 'mercadolivre', count: 5 },
        { marketplace: 'amazon', count: 3 },
      ])

      expect(platformBars(data)).toEqual([
        { key: 'shopee', label: 'Shopee', marketplace: 'shopee', count: 12 },
        { key: 'mercadolivre', label: 'Mercado Livre', marketplace: 'mercadolivre', count: 5 },
        { key: 'amazon', label: 'Amazon', marketplace: 'amazon', count: 3 },
      ])
    })

    it('junta o excedente em Outras lojas quando passa do limite', () => {
      const data = sendsToday([
        { marketplace: 'shopee', count: 70 },
        { marketplace: 'mercadolivre', count: 60 },
        { marketplace: 'amazon', count: 50 },
        { marketplace: 'magalu', count: 40 },
        { marketplace: 'shein', count: 30 },
        { marketplace: 'temu', count: 20 },
        { marketplace: 'kabum', count: 10 },
      ])

      const bars = platformBars(data, 5)

      expect(bars).toHaveLength(5)
      expect(bars.slice(0, 4).map((bar) => bar.key)).toEqual(['shopee', 'mercadolivre', 'amazon', 'magalu'])
      expect(bars[4]).toEqual({ key: 'others', label: 'Outras lojas', marketplace: null, count: 60 })
    })

    it('soma os envios sem produto no item Outros', () => {
      const data = sendsToday(
        [
          { marketplace: 'shopee', count: 8 },
          { marketplace: 'amazon', count: 2 },
        ],
        3,
      )

      expect(platformBars(data)).toEqual([
        { key: 'shopee', label: 'Shopee', marketplace: 'shopee', count: 8 },
        { key: 'amazon', label: 'Amazon', marketplace: 'amazon', count: 2 },
        { key: 'others', label: 'Outros', marketplace: null, count: 3 },
      ])
    })

    it('soma os envios sem produto dentro do Outros já existente', () => {
      const data = sendsToday(
        [
          { marketplace: 'shopee', count: 70 },
          { marketplace: 'mercadolivre', count: 60 },
          { marketplace: 'amazon', count: 50 },
          { marketplace: 'magalu', count: 40 },
          { marketplace: 'shein', count: 30 },
          { marketplace: 'temu', count: 20 },
          { marketplace: 'kabum', count: 10 },
        ],
        5,
      )

      const bars = platformBars(data, 5)

      expect(bars).toHaveLength(5)
      expect(bars[4]).toEqual({ key: 'others', label: 'Outros', marketplace: null, count: 65 })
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
