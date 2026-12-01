// ============================================================================
// Rótulos e formatação do Monitoramento de Envios (Admin → Envios).
// Fonte única para a TELA e para o PDF — evita a divergência de um lado mostrar
// "Ofertas" e o outro "autoOffer".
//
// Os horários do relatório são fixados em America/Sao_Paulo porque o período do
// histórico é consultado com -03:00 (`from`/`to` montados na página): o "dia" é
// o dia de Brasília, então o PDF usa o MESMO fuso para não "vazar" execuções
// para o dia seguinte na leitura.
// ============================================================================

export const REPORT_TIME_ZONE = 'America/Sao_Paulo'

export const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manual',
  scheduled: 'Agendado',
  bulk: 'Lote',
  automation: 'Automação',
  autoOffer: 'Ofertas',
  webhook: 'Webhook',
  unknown: 'Não classificado',
}

export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendente',
  PROCESSING: 'Processando',
  SENT: 'Enviado',
  FAILED: 'Falhou',
  CANCELLED: 'Cancelado',
  BLOCKED: 'Bloqueado',
  SKIPPED: 'Pulado',
}

export function sourceLabel(source: string | null | undefined): string {
  if (!source) return '—'
  return SOURCE_LABELS[source] ?? source
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return '—'
  return STATUS_LABELS[status] ?? status
}

/** `YYYY-MM-DD` → `DD/MM/YYYY` (o mesmo dia do filtro, sem conversão de fuso). */
export function formatDay(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return day
  return `${match[3]}/${match[2]}/${match[1]}`
}

function parts(iso: string): { date: string; time: string } | null {
  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return null
  const date = new Intl.DateTimeFormat('pt-BR', {
    timeZone: REPORT_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(value)
  const time = new Intl.DateTimeFormat('pt-BR', {
    timeZone: REPORT_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(value)
  return { date, time }
}

/** Data + hora no fuso do relatório; `—` para nulo/inválido. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const value = parts(iso)
  return value ? `${value.date} ${value.time}` : '—'
}

/** Só a hora no fuso do relatório; `—` para nulo/inválido. */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return parts(iso)?.time ?? '—'
}

/** Atraso em minutos → `+N min`; `—` quando não há atraso. */
export function formatLate(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes <= 0) return '—'
  return `+${Math.floor(minutes)} min`
}

/**
 * jsPDF usa as fontes padrão (WinAnsi): acentos do português saem certo, mas
 * emoji vira lixo. Remove emoji/variation selector/ZWJ/controle e normaliza
 * espaços — o texto continua legível no relatório.
 */
export function pdfSafeText(value: string | null | undefined): string {
  if (!value) return '—'
  // Emoji: jsPDF (fonte WinAnsi) não tem glifo para pictogramas.
  const withoutPictographs = value.replace(/\p{Extended_Pictographic}/gu, '')
  // Controle, variation selector, ZWJ e quebras de linha Unicode: fora.
  const withoutControls = [...withoutPictographs]
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0
      return code >= 0x20 && code !== 0x7f && code !== 0xfe0f && code !== 0x200d && code !== 0x2028 && code !== 0x2029
    })
    .join('')
  const cleaned = withoutControls.replace(/\s+/g, ' ').trim()
  return cleaned === '' ? '—' : cleaned
}
