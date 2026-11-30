import { describe, expect, it } from 'vitest'
import {
  formatDateTime,
  formatDay,
  formatLate,
  formatTime,
  pdfSafeText,
  sourceLabel,
  statusLabel,
} from './sendMonitorFormat.ts'
import { buildSendReportDoc, buildSendReportRows, sendReportFileName, summarizeSendReport } from './sendMonitorPdf.ts'
import type { IAdminSendHistoryItem } from '../../services/adminApi.ts'

// ============================================================================
// Relatório de envios (Admin → Envios → Detalhe → Exportar PDF).
// Testa a parte PURA: rótulos, formatação no fuso do relatório, linhas da
// tabela e nome do arquivo. O jsPDF em si é carregado só no clique.
// ============================================================================

function item(patch: Partial<IAdminSendHistoryItem> = {}): IAdminSendHistoryItem {
  return {
    id: 'e1',
    at: '2026-11-30T21:40:00.000Z',
    scheduledAt: '2026-11-30T21:36:00.000Z',
    sentAt: '2026-11-30T21:36:20.000Z',
    lateMinutes: null,
    source: 'autoOffer',
    status: 'SENT',
    groupId: '120363@g.us',
    groupName: 'Achadinhos',
    productId: 'p1',
    productTitle: 'Jogo de Lençol 400 fios',
    offerUrl: 'https://s.shopee.com.br/x',
    errorCode: null,
    errorMessage: null,
    ...patch,
  }
}

describe('sendMonitorFormat', () => {
  it('formata o dia do filtro sem conversão de fuso', () => {
    expect(formatDay('2026-11-30')).toBe('30/11/2026')
    expect(formatDay('30/11/2026')).toBe('30/11/2026')
  })

  it('usa America/Sao_Paulo (mesmo fuso do período da consulta)', () => {
    expect(formatTime('2026-11-30T21:36:15.000Z')).toBe('18:36')
    expect(formatDateTime('2026-11-30T21:36:15.000Z')).toBe('30/11/2026 18:36')
    expect(formatDateTime(null)).toBe('—')
    expect(formatTime('data-invalida')).toBe('—')
  })

  it('atraso só aparece quando existe', () => {
    expect(formatLate(12)).toBe('+12 min')
    expect(formatLate(0)).toBe('—')
    expect(formatLate(null)).toBe('—')
  })

  it('traduz origem/status e remove emoji (fonte padrão do PDF)', () => {
    expect(sourceLabel('autoOffer')).toBe('Ofertas')
    expect(statusLabel('PENDING')).toBe('Pendente')
    expect(pdfSafeText('🔥 Jogo de Lençol 400 fios — promoção')).toBe('Jogo de Lençol 400 fios — promoção')
    expect(pdfSafeText(null)).toBe('—')
  })
})

describe('buildSendReportRows', () => {
  it('monta as colunas na ordem da tela e troca nulos por travessão', () => {
    const [row] = buildSendReportRows([item()])
    expect(row).toEqual([
      '18:36',
      '18:36',
      'Ofertas',
      'Enviado',
      '—',
      'Achadinhos',
      'Jogo de Lençol 400 fios',
      '—',
    ])
  })

  it('mostra atraso e erro quando a mensagem está presa', () => {
    const [row] = buildSendReportRows([
      item({ status: 'PENDING', sentAt: null, lateMinutes: 14, errorCode: 'GROUP_UNAVAILABLE', productTitle: null }),
    ])
    expect(row?.[1]).toBe('—')
    expect(row?.[3]).toBe('Pendente')
    expect(row?.[4]).toBe('+14 min')
    expect(row?.[6]).toBe('—')
    expect(row?.[7]).toBe('GROUP_UNAVAILABLE')
  })
})

describe('summarizeSendReport', () => {
  it('conta por status, por origem e quantas estão atrasadas', () => {
    const summary = summarizeSendReport([
      item({ id: '1' }),
      item({ id: '2', status: 'PENDING', lateMinutes: 5, source: 'manual' }),
      item({ id: '3', status: 'PENDING', lateMinutes: null }),
      item({ id: '4', status: 'FAILED', errorCode: 'PROVIDER_UNAVAILABLE' }),
    ])
    expect(summary.total).toBe(4)
    expect(summary.byStatus).toEqual({ SENT: 1, PENDING: 2, FAILED: 1 })
    expect(summary.bySource).toEqual({ autoOffer: 3, manual: 1 })
    expect(summary.late).toBe(1)
  })

  it('lista vazia não quebra', () => {
    expect(summarizeSendReport([])).toEqual({ total: 0, byStatus: {}, bySource: {}, late: 0 })
  })
})

describe('sendReportFileName', () => {
  it('gera um slug seguro com e-mail e dia', () => {
    expect(sendReportFileName('tarcilaamaral1803@gmail.com', '2026-11-30')).toBe(
      'relatorio-envios-tarcilaamaral1803-gmail-com-2026-11-30.pdf',
    )
    expect(sendReportFileName(null, '2026-11-30')).toBe('relatorio-envios-usuario-2026-11-30.pdf')
    expect(sendReportFileName('  A+B@X.COM  ', '2026-11-30')).toBe('relatorio-envios-a-b-x-com-2026-11-30.pdf')
  })
})

describe('buildSendReportDoc (fumaça — jsPDF + autotable de verdade)', () => {
  it('gera um PDF válido com cabeçalho, resumo e as linhas do dia', async () => {
    const doc = await buildSendReportDoc({
      day: '2026-11-30',
      user: { userId: 'u1', name: 'tarcilaamaral1803 Cliente', email: 'tarcilaamaral1803@gmail.com', level: 'prime' },
      counter: {
        total: 8,
        sent: 1,
        bySource: { autoOffer: 7, manual: 1 },
        sentBySource: { autoOffer: 1 },
        lastReservedAt: '2026-11-30T21:36:00.000Z',
        lastSentAt: '2026-11-30T21:36:20.000Z',
      },
      items: [item(), item({ id: '2', status: 'PENDING', sentAt: null, lateMinutes: 9 })],
    })

    const bytes = doc.output('arraybuffer')
    expect(bytes.byteLength).toBeGreaterThan(2000)
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    // O nome do arquivo é responsabilidade do save (testado à parte).
    expect(sendReportFileName('tarcilaamaral1803@gmail.com', '2026-11-30')).toMatch(/\.pdf$/)
  })
})
