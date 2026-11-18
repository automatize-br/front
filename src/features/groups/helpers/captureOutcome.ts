import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { IMonitorCaptureView } from '../../../types/monitorCapture.ts'

export type CaptureTone = 'success' | 'warning' | 'info' | 'danger' | 'muted'

export interface CaptureOutcomeDescription {
  label: string
  tone: CaptureTone
  detail: string
}

const DAY_MS = 86_400_000

export function formatCaptureMoment(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const now = new Date()
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
  const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)
  if (days === 0) return `hoje, ${time}`
  if (days === 1) return `ontem, ${time}`
  const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date)
  return `${day}, ${time}`
}

function marketplaceName(value: string | null): string {
  if (!value) return ''
  return MARKETPLACE_LABELS[value as Marketplace] ?? value
}

function refusedDetail(view: IMonitorCaptureView): string {
  switch (view.reason) {
    case 'MONITORING_OFF':
      return 'A captura estava desligada ou sem automação'
    case 'LOOP':
      return 'O grupo é destino da própria automação'
    case 'NO_LINK':
      return 'Mensagem sem link de produto'
    case 'OWN_LINK':
      return 'O link já é seu'
    case 'MISSING_KEYWORD':
      return view.reasonDetail
        ? `Não tem nenhuma palavra obrigatória (${view.reasonDetail})`
        : 'Não tem nenhuma palavra obrigatória'
    case 'BLOCKED_KEYWORD':
      return view.reasonDetail
        ? `Tem a palavra bloqueada "${view.reasonDetail}"`
        : 'Tem uma palavra bloqueada'
    case 'MARKETPLACE_NOT_ALLOWED':
      return view.reasonDetail
        ? `Loja fora do filtro: ${marketplaceName(view.reasonDetail)} não está marcada`
        : 'Loja não reconhecida ou fora do filtro'
    case 'DUPLICATE':
      return view.reasonDetail ? `Repetida: já capturada nas últimas ${view.reasonDetail} h` : 'Repetida'
    case 'MARKETPLACE_NOT_CONNECTED':
      return view.reasonDetail
        ? `A conta ${marketplaceName(view.reasonDetail)} não está conectada na Vupia`
        : 'A conta da loja não está conectada'
    case 'PRODUCT_NOT_FOUND':
      return 'Não conseguimos ler o produto do link'
    default:
      return 'Oferta recusada pelos filtros da captura'
  }
}

export function describeCaptureOutcome(view: IMonitorCaptureView): CaptureOutcomeDescription {
  switch (view.outcome) {
    case 'sent':
      return {
        label: 'Enviada',
        tone: 'success',
        detail: view.autoOfferName
          ? `${formatCaptureMoment(view.sentAt)} por ${view.autoOfferName}`
          : formatCaptureMoment(view.sentAt),
      }
    case 'scheduled':
      return {
        label: 'Agendada',
        tone: 'warning',
        detail: view.autoOfferName
          ? `Sai ${formatCaptureMoment(view.scheduledAt)} por ${view.autoOfferName}`
          : `Sai ${formatCaptureMoment(view.scheduledAt)}`,
      }
    case 'waiting':
      return {
        label: 'Aguardando envio',
        tone: 'warning',
        detail: view.autoOfferName ? `Na fila de ${view.autoOfferName}` : 'Na fila da automação',
      }
    case 'queued':
      return {
        label: 'Na fila',
        tone: 'info',
        detail: 'Convertendo para o seu link',
      }
    case 'failed':
      return {
        label: 'Erro',
        tone: 'danger',
        detail: 'Não conseguimos processar esta oferta',
      }
    case 'expired':
      return {
        label: 'Expirada',
        tone: 'muted',
        detail: 'Ficou 24 h pronta e a automação não rodou',
      }
    case 'send_failed':
      return {
        label: 'Falhou no envio',
        tone: 'danger',
        detail: 'A automação não conseguiu enviar',
      }
    case 'refused':
      return {
        label: 'Recusada',
        tone: 'danger',
        detail: refusedDetail(view),
      }
  }
}
