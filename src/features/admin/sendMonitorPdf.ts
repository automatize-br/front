// ============================================================================
// Relatório de envios em PDF — 100% no FRONT, sem chamada nova à API.
//
// Fluxo: Admin → Envios → Detalhe → "Exportar PDF". A página busca TODAS as
// páginas do histórico do dia (a API pagina de 50 em 50) e entrega aqui o
// conjunto completo + os dados da consulta (página/limite/total).
//
// O documento é montado em SEÇÕES — identificação, resumo, origem, status,
// execuções e "dados do relatório/paginação" — para leitura e auditoria.
//
// Por que PDF de TEXTO (jsPDF/autotable) e não HTML → PDF:
//   converter HTML em PDF no navegador exige rasterizar (html2canvas): o texto
//   deixa de ser selecionável/pesquisável (pior para auditar), o arquivo cresce
//   e as cores `oklch` do Tailwind 4 não são suportadas pelo html2canvas.
//   Aqui o PDF nasce vetorial: texto real, copiável e buscável.
//
// jsPDF/jspdf-autotable entram por `import()` dinâmico: quem não exporta não
// baixa o chunk (~140 kB gzip) — o resto do painel não é afetado.
// ============================================================================

import {
  formatDateTime,
  formatDay,
  formatLate,
  formatTime,
  pdfSafeText,
  REPORT_TIME_ZONE,
  sourceLabel,
  statusLabel,
} from './sendMonitorFormat.ts'
import type { IAdminSendDetail, IAdminSendHistoryItem } from '../../services/adminApi.ts'

/** Cabeçalho da tabela principal — mesma ordem/colunas da tela. */
export const SEND_REPORT_HEADERS = [
  'Agendado',
  'Enviado',
  'Origem',
  'Status',
  'Atraso',
  'Grupo',
  'Produto',
  'Erro',
] as const

export interface SendReportSummary {
  total: number
  byStatus: Record<string, number>
  bySource: Record<string, number>
  late: number
}

/** Linhas da tabela (texto puro, na ordem de `SEND_REPORT_HEADERS`).
 *
 * Só a HORA nas colunas de agendado/enviado: o relatório é de UM dia (o dia
 * aparece no cabeçalho), e data+hora não cabe na coluna sem quebrar a linha.
 */
export function buildSendReportRows(items: IAdminSendHistoryItem[]): string[][] {
  return items.map((item) => [
    formatTime(item.scheduledAt),
    formatTime(item.sentAt),
    sourceLabel(item.source),
    statusLabel(item.status),
    formatLate(item.lateMinutes),
    pdfSafeText(item.groupName ?? item.groupId),
    pdfSafeText(item.productTitle),
    pdfSafeText(item.errorCode),
  ])
}

export function summarizeSendReport(items: IAdminSendHistoryItem[]): SendReportSummary {
  const byStatus: Record<string, number> = {}
  const bySource: Record<string, number> = {}
  let late = 0
  for (const item of items) {
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1
    bySource[item.source] = (bySource[item.source] ?? 0) + 1
    if (item.lateMinutes !== null && item.lateMinutes > 0) late += 1
  }
  return { total: items.length, byStatus, bySource, late }
}

/** Nome do arquivo: `relatorio-envios-<email>-<dia>.pdf` (slug simples). */
export function sendReportFileName(email: string | null | undefined, day: string): string {
  const who = (email ?? 'usuario')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `relatorio-envios-${who || 'usuario'}-${day}.pdf`
}

/** Dados da consulta feita na API (para a seção de paginação do relatório). */
export interface SendReportQueryInfo {
  /** Quantas páginas a API devolveu para o dia. */
  pages: number
  /** Registros por página usados na consulta. */
  perPage: number
  /** Total de registros informado pela API. */
  total: number
}

export interface SendReportInput {
  /** Dia consultado, no formato `YYYY-MM-DD`. */
  day: string
  user: IAdminSendDetail['user']
  counter: IAdminSendDetail['counter']
  items: IAdminSendHistoryItem[]
  /** Paginação da consulta (a página preenche ao buscar todas as páginas). */
  query?: SendReportQueryInfo
}

const BRAND_RGB: [number, number, number] = [76, 29, 149]
const MUTED_RGB: [number, number, number] = [104, 100, 118]
const LIGHT_RGB: [number, number, number] = [248, 246, 252]
const LINE_RGB: [number, number, number] = [222, 216, 234]

/** Lista `rótulo: valor` a partir de um record, ordenada por quantidade. */
function rankedEntries(record: Record<string, number> | null | undefined): Array<[string, number]> {
  if (!record) return []
  return Object.entries(record)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
}

function rankedRows(record: Record<string, number> | null | undefined, label: (key: string) => string): Array<[string, number]> {
  const entries = rankedEntries(record)
  if (entries.length === 0) return [['—', 0]]
  return entries.map(([key, count]) => [label(key), count])
}

/**
 * Monta e baixa o PDF do período. Lança se o documento não puder ser gerado
 * (a página trata e mostra o erro) — nada aqui depende da API.
 */
export async function exportSendMonitorPdf(input: SendReportInput): Promise<void> {
  const doc = await buildSendReportDoc(input)
  doc.save(sendReportFileName(input.user?.email ?? 'usuario', input.day))
}

/**
 * Gera o documento (sem baixar). Separado do `save` para o teste de fumaça
 * poder validar o PDF de verdade (jsPDF + autotable) sem tocar no download.
 */
export async function buildSendReportDoc(input: SendReportInput) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 12
  const bottomLimit = pageHeight - 16
  const dayLabel = formatDay(input.day)
  const email = input.user?.email ?? '—'
  const summary = summarizeSendReport(input.items)
  const reserved = input.counter?.total ?? summary.total
  const confirmed = input.counter?.sent ?? 0
  const exportedAt = formatDateTime(new Date().toISOString())

  const lastTableY = () =>
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? bottomLimit

  const continuationHeader = (data: { pageNumber: number }) => {
    if (data.pageNumber <= 1) return
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...BRAND_RGB)
    doc.text(`Relatório de envios · ${pdfSafeText(email)} · ${dayLabel} (continuação)`, marginX, 11)
  }

  type AutoTableOptions = Parameters<typeof autoTable>[1]

  /** Tabela com o padrão do relatório; devolve o Y final. */
  const table = (
    startY: number,
    head: string[][],
    body: Array<Array<string | number>>,
    extra: Partial<AutoTableOptions> = {},
  ) => {
    autoTable(doc, {
      startY,
      margin: { top: 18, left: marginX, right: marginX, bottom: 16 },
      head,
      body,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.3,
        overflow: 'linebreak',
        textColor: [30, 30, 30],
        lineColor: LINE_RGB,
        lineWidth: 0.1,
        valign: 'middle',
      },
      headStyles: {
        fillColor: BRAND_RGB,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      alternateRowStyles: { fillColor: LIGHT_RGB },
      didDrawPage: continuationHeader,
      ...extra,
    })
    return lastTableY()
  }

  /** Título de seção (barra roxa + texto). Quebra a página se não couber. */
  const section = (title: string, y: number, reserve = 22): number => {
    let top = y
    if (top > bottomLimit - reserve) {
      doc.addPage()
      top = 20
    }
    doc.setFillColor(...BRAND_RGB)
    doc.rect(marginX, top - 3.2, 1.8, 4.4, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...BRAND_RGB)
    doc.text(title, marginX + 4, top)
    return top + 3.5
  }

  // ── Cabeçalho (página 1) ────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...BRAND_RGB)
  doc.text('Relatório de envios', marginX, 15)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED_RGB)
  doc.text(
    `Período: ${dayLabel} · Fuso: ${REPORT_TIME_ZONE} · Gerado em ${exportedAt}`,
    marginX,
    21,
  )

  doc.setDrawColor(...LINE_RGB)
  doc.setLineWidth(0.3)
  doc.line(marginX, 24, pageWidth - marginX, 24)

  // ── 1. Identificação ────────────────────────────────────────────────────
  let y = section('1. Identificação', 31)
  y = table(
    y,
    [],
    [
      ['Usuário', input.user ? pdfSafeText(input.user.name) : 'Usuário não identificado'],
      ['E-mail', pdfSafeText(input.user?.email)],
      ['ID do usuário', pdfSafeText(input.user?.userId)],
      ['Nível / plano', pdfSafeText(input.user?.level)],
    ],
    {
      tableWidth: 150,
      columnStyles: { 0: { cellWidth: 34, fontStyle: 'bold' }, 1: { cellWidth: 116 } },
    },
  )

  // ── 2. Resumo do período ────────────────────────────────────────────────
  y = section('2. Resumo do período', y + 4)
  y = table(
    y,
    [['Reservados', 'Confirmados', 'Atrasados', 'Execuções listadas']],
    [[reserved, confirmed, summary.late, summary.total]],
    {
      tableWidth: 150,
      headStyles: { halign: 'center' },
      columnStyles: {
        0: { cellWidth: 37.5, halign: 'center' },
        1: { cellWidth: 37.5, halign: 'center' },
        2: { cellWidth: 37.5, halign: 'center' },
        3: { cellWidth: 37.5, halign: 'center' },
      },
    },
  )

  // ── 3. Por origem e por status (lado a lado) ────────────────────────────
  y = section('3. Origem e status das execuções', y + 4)
  table(y, [['Origem', 'Qtd']], rankedRows(input.counter?.bySource, sourceLabel), {
    tableWidth: 60,
    margin: { left: marginX },
    columnStyles: { 0: { cellWidth: 44 }, 1: { cellWidth: 16, halign: 'center' } },
  })
  table(y, [['Status', 'Qtd']], rankedRows(summary.byStatus, statusLabel), {
    tableWidth: 60,
    margin: { left: marginX + 64 },
    columnStyles: { 0: { cellWidth: 44 }, 1: { cellWidth: 16, halign: 'center' } },
  })
  // A segunda tabela é a mais alta (mesmo número de linhas) — usa o final dela.
  y = lastTableY()

  // ── 4. Dados do relatório e paginação ───────────────────────────────────
  y = section('4. Dados do relatório e paginação', y + 4, 48)
  const query = input.query
  y = table(
    y,
    [],
    [
      ['Fonte', 'Admin > Envios > Detalhe do usuário > Histórico do dia'],
      ['Dia consultado', `${dayLabel} (${REPORT_TIME_ZONE})`],
      ['Registros listados', summary.total],
      [
        'Consulta à API',
        query
          ? `${query.pages} página(s) · ${query.perPage} por página · ${query.total} registro(s)`
          : `${summary.total} registro(s)`,
      ],
      ['Gerado em', exportedAt],
    ],
    {
      tableWidth: 200,
      columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 160 } },
    },
  )

  // ── 5. Execuções do período ─────────────────────────────────────────────
  // A listagem é o conteúdo principal: se não couber inteira no que resta da
  // página, começa numa página nova (nunca "pinga" 1–2 linhas na seguinte).
  const rows = buildSendReportRows(input.items)
  const tableReserve = Math.min(20 + rows.length * 7, 150)
  y = section(`5. Execuções do período (${summary.total})`, y + 4, tableReserve)
  table(
    y,
    [[...SEND_REPORT_HEADERS]],
    rows.length > 0 ? rows : [['—', '—', '—', '—', '—', 'Nenhuma execução no período', '', '']],
    {
      styles: { fontSize: 7, cellPadding: 1.2, valign: 'top' },
      columnStyles: {
        0: { cellWidth: 17, halign: 'center' },
        1: { cellWidth: 17, halign: 'center' },
        2: { cellWidth: 17 },
        3: { cellWidth: 19 },
        4: { cellWidth: 13, halign: 'center' },
        5: { cellWidth: 52 },
        6: { cellWidth: 108 },
        7: { cellWidth: 30 },
      },
    },
  )

  // ── Rodapé em TODAS as páginas (só agora sabemos o total) ───────────────
  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...MUTED_RGB)
    doc.text(`Relatório de envios · ${pdfSafeText(email)} · ${dayLabel}`, marginX, pageHeight - 7)
    doc.text(`Página ${page} de ${totalPages}`, pageWidth - marginX, pageHeight - 7, { align: 'right' })
  }

  return doc
}
