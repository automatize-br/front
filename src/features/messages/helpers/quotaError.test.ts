import { describe, expect, it } from 'vitest'
import { parseQuotaErrorDetails } from './quotaError.ts'

// ============================================================================
// Contrato do erro de cota do AGENDAMENTO (400 PLAN_LIMIT_REACHED).
// A API manda os grupos em lista; o parser precisa ser tolerante a payload
// velho/nulo (a UI cai no `message` simples).
// ============================================================================

describe('parseQuotaErrorDetails', () => {
  it('lê a lista de grupos e o total do usuário', () => {
    const details = parseQuotaErrorDetails({
      reason: 'GROUP_DAILY',
      dateLabel: '27/11/2026',
      dailyPerGroup: 15,
      groups: [
        { groupId: 'g1', name: 'Grupo A', used: 15, planned: 0, total: 15, limit: 15, remaining: 0 },
        { groupId: 'g2', name: 'Grupo B', used: 10, planned: 5, total: 15, limit: 15, remaining: 0 },
      ],
      userTotal: { used: 20, planned: 10, total: 30, limit: 30, remaining: 0 },
      hint: 'Escolha outro dia/horário.',
    })
    expect(details).not.toBeNull()
    expect(details?.dateLabel).toBe('27/11/2026')
    expect(details?.groups).toHaveLength(2)
    expect(details?.groups[0]).toMatchObject({ groupId: 'g1', name: 'Grupo A', total: 15, limit: 15 })
    expect(details?.userTotal).toMatchObject({ total: 30, limit: 30 })
    expect(details?.hint).toMatch(/outro dia/)
  })

  it('payload nulo/antigo → null (a UI usa a mensagem simples)', () => {
    expect(parseQuotaErrorDetails(null)).toBeNull()
    expect(parseQuotaErrorDetails(undefined)).toBeNull()
    expect(parseQuotaErrorDetails({})).toBeNull()
    expect(parseQuotaErrorDetails({ groups: 'nada' })).toBeNull()
  })

  it('ignora itens inválidos e calcula remaining quando falta', () => {
    const details = parseQuotaErrorDetails({
      groups: [
        { groupId: 'g1', name: 'Grupo A', total: 17, limit: 15 },
        { groupId: '', total: 1, limit: 1 },
        { groupId: 'g3', name: 'Grupo C' },
      ],
    })
    expect(details?.groups).toHaveLength(1)
    expect(details?.groups[0]?.remaining).toBe(0)
    expect(details?.userTotal).toBeNull()
  })
})
