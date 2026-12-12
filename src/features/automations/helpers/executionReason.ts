import type { IAutomationLastExecution } from '../../../types/automation.ts'

// ============================================================================
// Tradução do resultado da última execução da automação para o usuário.
//
// O backend registra o motivo do "pulo" com códigos técnicos
// (`LIMIT_REACHED`, `REPEAT_SKIPPED`, ...). Antes isso só existia no admin —
// o usuário via "a automação não está disparando" sem saber por quê
// (suporte 19/11/2026). Aqui traduzimos para uma frase acionável.
// ============================================================================

export type ExecutionTone = 'success' | 'warning' | 'danger'

export interface ExecutionDescription {
  tone: ExecutionTone
  title: string
  detail: string
}

const REASON_BY_CODE: Record<string, ExecutionDescription> = {
  LIMIT_REACHED: {
    tone: 'danger',
    title: 'Plano sem capacidade de envio',
    detail:
      'O plano atual não libera envios (cota por grupo ou limite por hora igual a zero). Ajuste o plano para a automação voltar.',
  },
  DAILY_OFFER_LIMIT_REACHED: {
    tone: 'warning',
    title: 'Cota diária do plano atingida',
    detail:
      'Você já enviou todas as ofertas de hoje permitidas por grupo. A automação volta automaticamente após a meia-noite. ' +
      'Para enviar mais por dia, faça upgrade ou aumente o intervalo entre as ofertas.',
  },
  HOURLY_LIMIT_REACHED: {
    tone: 'warning',
    title: 'Limite por hora atingido',
    detail: 'O número já enviou o máximo desta hora. A automação retoma no início da próxima hora.',
  },
  WINDOW_CLOSED: {
    tone: 'warning',
    title: 'Janela de envio encerrada',
    detail: 'A janela configurada terminou. A automação volta no próximo horário da janela.',
  },
  REPEAT_SKIPPED: {
    tone: 'warning',
    title: 'Produtos repetidos',
    detail:
      'As ofertas selecionadas já foram enviadas recentemente para esses grupos. Cadastre mais produtos ou reduza os dias de repetição.',
  },
  THROTTLED: {
    tone: 'warning',
    title: 'Limite por hora atingido',
    detail: 'O número já enviou o máximo da hora. A automação retoma no início da próxima hora.',
  },
  PLAN_LIMIT_REACHED: {
    tone: 'danger',
    title: 'Teto diário do plano atingido',
    detail: 'O limite de envios por dia do seu plano foi alcançado. Os envios voltam após a renovação diária.',
  },
  NO_SPACE_IN_WINDOW: {
    tone: 'warning',
    title: 'Sem espaço na janela',
    detail: 'Não há mais horário livre dentro da janela configurada. Amplie a janela ou reduza o intervalo.',
  },
  SEARCH_ML_CAPTURE_PENDING: {
    tone: 'warning',
    title: 'Mercado Livre aguardando captura',
    detail:
      'O Mercado Livre não entrega preço pela API. Mantenha o navegador aberto com a extensão conectada: ' +
      'ela captura um lote de ofertas por listagem. As outras plataformas continuam normalmente no rodízio.',
  },
  NO_ELIGIBLE_PRODUCTS: {
    tone: 'warning',
    title: 'Nenhuma oferta encontrada',
    detail: 'Não foram encontrados produtos elegíveis com os filtros atuais. Ajuste categorias, plataformas ou critério.',
  },
}

const DEFAULT_REASON: ExecutionDescription = {
  tone: 'warning',
  title: 'Execução sem envio',
  detail: 'A última execução não gerou envios. Confira grupos selecionados, produtos e janela de funcionamento.',
}

/** Descreve a última execução (ou `null` quando ainda não executou). */
export function describeLastExecution(
  execution: IAutomationLastExecution | null | undefined,
): ExecutionDescription | null {
  if (!execution) return null
  if (execution.status === 'COMPLETED' || execution.status === 'PARTIAL') {
    return {
      tone: 'success',
      title: 'Última execução enviou ofertas',
      detail:
        execution.scheduledCount > 0
          ? `${execution.scheduledCount} envio(s) agendado(s) para os grupos selecionados.`
          : 'Execução concluída sem novos envios.',
    }
  }
  if (execution.status === 'FAILED') {
    return {
      tone: 'danger',
      title: 'A última execução falhou',
      detail: execution.errorMessage ?? 'Erro inesperado ao montar os envios. Tente executar novamente.',
    }
  }
  const code = execution.errorCode ?? ''
  const byCode = REASON_BY_CODE[code]
  if (byCode) return byCode
  // Código novo/desconhecido: o backend já manda um motivo legível — usa ele em
  // vez do texto genérico (era o que escondia "cota diária atingida" no card).
  if (execution.errorMessage) {
    return { tone: 'warning', title: 'Execução sem envio', detail: execution.errorMessage }
  }
  return DEFAULT_REASON
}

/** "há 5 min" / "há 2 h" — usado no card da automação. */
export function formatRelativeTime(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return ''
  const timestamp = new Date(iso).getTime()
  if (!Number.isFinite(timestamp)) return ''
  const diffMinutes = Math.round((timestamp - now.getTime()) / 60_000)
  const formatter = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
  if (Math.abs(diffMinutes) < 60) return formatter.format(diffMinutes, 'minute')
  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) return formatter.format(diffHours, 'hour')
  return formatter.format(Math.round(diffHours / 24), 'day')
}
