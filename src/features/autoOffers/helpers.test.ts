import { describe, it, expect } from 'vitest'
import {
  buildIntervalOptions,
  categoryLabel,
  labelForMarketplace,
  shortDateTime,
  toDateInputValue,
  toggleInList,
  composeFormValidationError,
  lastExecutionBadge,
  lastExecutionMessage,
  mergeCategoryOptions,
  splitCategories,
  normalizeSearch,
  offersStepError,
  scheduleStepError,
  destinationsStepError,
  scheduleSummary,
  joinPt,
  automationSummary,
  childrenOf,
  isTileChecked,
  toggleTile,
  toggleSubcategory,
  applyCategoryChange,
} from './helpers.ts'
import { PRODUCT_CATEGORY_LABELS, MARKETPLACE_LABELS } from '../../types/marketplace.ts'
import type { CategoryTreeNode } from '../../types/marketplace.ts'

// ============================================================================
// TESTES UNITÁRIOS — helpers puros da página de Ofertas Automáticas
// (validação do formulário, badges da última execução, formatação, toggle)
// ============================================================================

const FORM_OK = {
  name: 'Achadinhos',
  categoriesCount: 1,
  windowStart: '08:00',
  windowEnd: '22:00',
  minInterval: 40,
  maxInterval: 70,
  repeatDays: 7,
  dailyPerGroup: '',
  startDate: '',
  endDate: '',
  selectedGroups: 2,
  sendingLimit: null as number | null,
}

describe('autoOffers/helpers', () => {
  it('composeFormValidationError: vazio quando o form é válido e erro na PRIMEIRA violação', () => {
    expect(composeFormValidationError(FORM_OK)).toBe(null)
    expect(composeFormValidationError({ ...FORM_OK, name: ' ' })).toBe('Informe um nome.')
    expect(composeFormValidationError({ ...FORM_OK, name: 'a'.repeat(81) })).toBe('O nome deve ter até 80 caracteres.')
    expect(composeFormValidationError({ ...FORM_OK, categoriesCount: 0 })).toBe('Escolha ao menos uma categoria.')
    expect(composeFormValidationError({ ...FORM_OK, windowStart: '8' })).toBe('Informe os horários da janela (HH:MM).')
    expect(composeFormValidationError({ ...FORM_OK, windowStart: '23:00' })).toBe('O horário de início deve ser antes do fim.')
    expect(composeFormValidationError({ ...FORM_OK, minInterval: 0 })).toBe('Intervalo mínimo de 2 minutos (por grupo).')
    expect(composeFormValidationError({ ...FORM_OK, minInterval: 80 })).toBe('O intervalo mínimo não pode ser maior que o máximo.')
    expect(composeFormValidationError({ ...FORM_OK, repeatDays: 31 })).toBe('Evitar repetidos: entre 0 e 30 dias.')
    expect(composeFormValidationError({ ...FORM_OK, dailyPerGroup: '0' })).toBe('Ofertas/dia por grupo: entre 1 e 1000.')
    expect(composeFormValidationError({ ...FORM_OK, startDate: '2026-02-10', endDate: '2026-02-09' })).toBe('A data de término deve ser depois do início.')
    expect(composeFormValidationError({ ...FORM_OK, selectedGroups: 4, sendingLimit: 3 })).toBe(
      'Selecione no máximo 3 grupo(s) — limite do seu plano.',
    )
  })

  it('lastExecutionBadge: variante por status + plural de agendadas + fallback', () => {
    expect(lastExecutionBadge({ status: 'COMPLETED', scheduledCount: 1, startedAt: '', error: null })).toEqual({
      variant: 'success',
      label: 'Última: concluída (1 agendada)',
    })
    expect(lastExecutionBadge({ status: 'COMPLETED', scheduledCount: 3, startedAt: '', error: null }).label).toBe('Última: concluída (3 agendadas)')
    expect(lastExecutionBadge({ status: 'PARTIAL', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('warning')
    expect(lastExecutionBadge({ status: 'FAILED', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('danger')
    expect(lastExecutionBadge({ status: 'RUNNING', scheduledCount: 0, startedAt: '', error: null }).variant).toBe('info')
    expect(lastExecutionBadge({ status: 'SKIPPED', scheduledCount: 0, startedAt: '', error: null }).label).toBe('Última: pulada')
  })

  it('toggleInList: adiciona e remove idempotente', () => {
    let ids: string[] = []
    ids = toggleInList(ids, 'a')
    ids = toggleInList(ids, 'b')
    expect(ids).toEqual(['a', 'b'])
    ids = toggleInList(ids, 'a')
    expect(ids).toEqual(['b'])
    ids = toggleInList(ids, 'b')
    expect(ids).toEqual([])
  })

  it('categoryLabel / labelForMarketplace: catálogo + fallback capitalizado', () => {
    expect(categoryLabel('eletronicos')).toBe(PRODUCT_CATEGORY_LABELS['eletronicos'])
    expect(categoryLabel('categoria-curada-x')).toBe('Categoria-curada-x')
    expect(labelForMarketplace('shopee')).toBe(MARKETPLACE_LABELS['shopee'])
    expect(labelForMarketplace('lojazinha')).toBe('lojazinha')
  })

  it('shortDateTime: null → "—"; data válida → formato pt-BR', () => {
    expect(shortDateTime(null)).toBe('—')
    const formatted = shortDateTime('2026-02-10T15:30:00Z')
    expect(formatted).toMatch(/\/2026/)
    expect(formatted).toMatch(/:/)
  })

  it('toDateInputValue mostra a data no fuso de Brasília', () => {
    expect(toDateInputValue('2026-11-23T03:00:00.000Z', 'America/Sao_Paulo')).toBe('2026-11-23')
    expect(toDateInputValue(null, 'America/Sao_Paulo')).toBe('')
  })
})

describe('autoOffers/helpers — assistente em 3 etapas', () => {
  it('mergeCategoryOptions: canonical na ordem + curated sem duplicar', () => {
    expect(mergeCategoryOptions(['eletronicos', 'casa'], ['casa', 'beleza', 'eletronicos', 'pets'])).toEqual([
      'eletronicos',
      'casa',
      'beleza',
      'pets',
    ])
  })

  it('splitCategories: separa por origem e ignora desconhecidos', () => {
    expect(splitCategories(['casa', 'beleza', 'x', 'eletronicos'], ['eletronicos', 'casa'], ['beleza', 'pets'])).toEqual({
      canonical: ['casa', 'eletronicos'],
      curated: ['beleza'],
    })
  })

  it('normalizeSearch: minúsculas e sem acentos', () => {
    expect(normalizeSearch('  Eletrônicos  ')).toBe('  eletronicos  ')
  })

  it('offersStepError: nome e categorias na mesma ordem', () => {
    expect(offersStepError({ name: ' ', categoriesCount: 0 })).toBe('Informe um nome.')
    expect(offersStepError({ name: 'a'.repeat(81), categoriesCount: 0 })).toBe('O nome deve ter até 80 caracteres.')
    expect(offersStepError({ name: 'Achadinhos', categoriesCount: 0 })).toBe('Escolha ao menos uma categoria.')
    expect(offersStepError({ name: 'Achadinhos', categoriesCount: 1 })).toBe(null)
  })

  it('scheduleStepError: mantém a ordem atual e valida os dias por último', () => {
    const valid = {
      windowStart: '08:00',
      windowEnd: '22:00',
      minInterval: 40,
      maxInterval: 70,
      repeatDays: 7,
      dailyPerGroup: '',
      startDate: '',
      endDate: '',
    }
    expect(scheduleStepError({ ...valid, windowStart: '8' })).toBe('Informe os horários da janela (HH:MM).')
    expect(scheduleStepError({ ...valid, windowStart: '23:00' })).toBe('O horário de início deve ser antes do fim.')
    expect(scheduleStepError({ ...valid, minInterval: 0 })).toBe('Intervalo mínimo de 2 minutos (por grupo).')
    expect(scheduleStepError({ ...valid, minInterval: 80 })).toBe('O intervalo mínimo não pode ser maior que o máximo.')
    expect(scheduleStepError({ ...valid, repeatDays: 31 })).toBe('Evitar repetidos: entre 0 e 30 dias.')
    expect(scheduleStepError({ ...valid, dailyPerGroup: '0' })).toBe('Ofertas/dia por grupo: entre 1 e 1000.')
    expect(scheduleStepError({ ...valid, startDate: '2026-02-10', endDate: '2026-02-09' })).toBe(
      'A data de término deve ser depois do início.',
    )
    expect(scheduleStepError({ ...valid, daysCount: 0 })).toBe('Selecione ao menos um dia da semana.')
    expect(scheduleStepError({ ...valid, daysCount: 7 })).toBe(null)
  })

  it('destinationsStepError: limite do plano', () => {
    expect(destinationsStepError({ selectedGroups: 4, sendingLimit: 3 })).toBe(
      'Selecione no máximo 3 grupo(s) — limite do seu plano.',
    )
    expect(destinationsStepError({ selectedGroups: 3, sendingLimit: 3 })).toBe(null)
    expect(destinationsStepError({ selectedGroups: 10, sendingLimit: null })).toBe(null)
  })

  it('composeFormValidationError: dias só são validados quando daysCount vem definido', () => {
    expect(composeFormValidationError({ ...FORM_OK, daysCount: undefined })).toBe(null)
    expect(composeFormValidationError({ ...FORM_OK, daysCount: 7 })).toBe(null)
    expect(composeFormValidationError({ ...FORM_OK, daysCount: 0 })).toBe('Selecione ao menos um dia da semana.')
  })

  it('joinPt: zero, um, dois e três itens', () => {
    expect(joinPt([])).toBe('')
    expect(joinPt(['A'])).toBe('A')
    expect(joinPt(['A', 'B'])).toBe('A e B')
    expect(joinPt(['A', 'B', 'C'])).toBe('A, B e C')
  })

  it('scheduleSummary: todos os dias e subconjunto na ordem canônica', () => {
    expect(
      scheduleSummary({
        days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
        windowStart: '08:00',
        windowEnd: '22:00',
        minInterval: 40,
        maxInterval: 70,
      }),
    ).toBe('Todos os dias, das 08:00 às 22:00 · Intervalos de 40 a 70 min')
    expect(
      scheduleSummary({
        days: ['fri', 'mon', 'wed'],
        windowStart: '08:00',
        windowEnd: '22:00',
        minInterval: 40,
        maxInterval: 70,
      }),
    ).toBe('Seg, Qua, Sex, das 08:00 às 22:00 · Intervalos de 40 a 70 min')
  })

  it('automationSummary: plataformas, plural de categorias/grupos e limite diário', () => {
    expect(
      automationSummary({
        name: 'Achadinhos',
        marketplaces: ['shopee', 'amazon'],
        categoriesCount: 3,
        scheduleText: 'Todos os dias, das 08:00 às 22:00 · Intervalos de 40 a 70 min',
        dailyPerGroup: 10,
        groupsCount: 2,
      }),
    ).toEqual([
      'Achadinhos · Shopee e Amazon · 3 categorias',
      'Todos os dias, das 08:00 às 22:00 · Intervalos de 40 a 70 min · Até 10 ofertas/dia por grupo · 2 grupos',
    ])
    expect(
      automationSummary({
        name: 'Achadinhos',
        marketplaces: [],
        categoriesCount: 1,
        scheduleText: 'Seg, das 08:00 às 22:00',
        dailyPerGroup: null,
        groupsCount: 1,
      }),
    ).toEqual(['Achadinhos · Todas as plataformas · 1 categoria', 'Seg, das 08:00 às 22:00 · 1 grupo'])
  })
})

describe('autoOffers/helpers — árvore de categorias', () => {
  const TREE: CategoryTreeNode[] = [
    { id: 'eletrodomesticos', label: 'Eletrodomésticos', parent: null },
    { id: 'air-fryers', label: 'Air fryers', parent: 'eletrodomesticos' },
    { id: 'cafeteiras', label: 'Cafeteiras', parent: 'eletrodomesticos' },
    { id: 'eletronicos', label: 'Eletrônicos', parent: null },
    { id: 'fones', label: 'Fones de ouvido', parent: 'eletronicos' },
  ]

  it('childrenOf: devolve só os filhos do pai', () => {
    expect(childrenOf(TREE, 'eletrodomesticos').map((node) => node.id)).toEqual(['air-fryers', 'cafeteiras'])
    expect(childrenOf(TREE, 'eletronicos').map((node) => node.id)).toEqual(['fones'])
    expect(childrenOf(TREE, 'nao-existe')).toEqual([])
  })

  it('isTileChecked: pai marcado ou qualquer filho marcado', () => {
    expect(isTileChecked([], 'eletrodomesticos', TREE)).toBe(false)
    expect(isTileChecked(['eletrodomesticos'], 'eletrodomesticos', TREE)).toBe(true)
    expect(isTileChecked(['air-fryers'], 'eletrodomesticos', TREE)).toBe(true)
    expect(isTileChecked(['eletronicos'], 'eletrodomesticos', TREE)).toBe(false)
  })

  it('toggleTile: remove pai, remove filhos ou adiciona o pai', () => {
    expect(toggleTile(['eletrodomesticos'], 'eletrodomesticos', TREE)).toEqual([])
    expect(toggleTile(['air-fryers', 'cafeteiras'], 'eletrodomesticos', TREE)).toEqual([])
    expect(toggleTile([], 'eletrodomesticos', TREE)).toEqual(['eletrodomesticos'])
  })

  it('toggleSubcategory: refinar remove o pai e alterna o filho', () => {
    expect(toggleSubcategory(['eletrodomesticos', 'fones'], 'air-fryers', TREE)).toEqual(['fones', 'air-fryers'])
    expect(toggleSubcategory(['air-fryers'], 'air-fryers', TREE)).toEqual([])
    expect(toggleSubcategory(['air-fryers'], 'cafeteiras', TREE)).toEqual(['air-fryers', 'cafeteiras'])
  })
})

describe('autoOffers/helpers — teto de categorias (maxCategories)', () => {
  it('applyCategoryChange deixa passar dentro do teto', () => {
    const result = applyCategoryChange(['a'], ['a', 'b'], 3)
    expect(result).toEqual({ ids: ['a', 'b'], blocked: false })
  })

  it('acima do teto ignora a ação e sinaliza bloqueio (não envia payload inválido)', () => {
    const result = applyCategoryChange(['a', 'b'], ['a', 'b', 'c'], 2)
    expect(result).toEqual({ ids: ['a', 'b'], blocked: true })
  })

  it('remove duplicatas antes de contar', () => {
    expect(applyCategoryChange([], ['a', 'a', 'b'], 2)).toEqual({ ids: ['a', 'b'], blocked: false })
  })

  it('offersStepError reclama quando passa do teto (com o número no texto)', () => {
    expect(offersStepError({ name: 'X', categoriesCount: 31, maxCategories: 30 })).toBe(
      'Escolha no máximo 30 categorias.',
    )
    expect(offersStepError({ name: 'X', categoriesCount: 30, maxCategories: 30 })).toBeNull()
  })
})

describe('autoOffers/helpers — teto diário do plano', () => {
  const base = {
    windowStart: '08:00',
    windowEnd: '22:00',
    minInterval: 10,
    maxInterval: 60,
    repeatDays: 7,
    startDate: '',
    endDate: '',
    daysCount: 7,
    minGapMinutes: 10,
  }

  it('aceita até o teto do plano e recusa acima com mensagem de upgrade', () => {
    // Plus = 15 por dia por grupo; a cliente configurou 42 e a automação parava
    // no 15º envio com "Cota/gap/janela esgotados" (25/11/2026).
    expect(scheduleStepError({ ...base, dailyPerGroup: '15', planDailyPerGroup: 15 })).toBeNull()
    expect(scheduleStepError({ ...base, dailyPerGroup: '14', planDailyPerGroup: 15 })).toBeNull()
    expect(scheduleStepError({ ...base, dailyPerGroup: '42', planDailyPerGroup: 15 })).toBe(
      'Seu plano permite até 15 ofertas por dia por grupo. Ajuste o limite ou faça upgrade.',
    )
  })

  it('sem teto do plano (0) mantém só a faixa 1..1000', () => {
    expect(scheduleStepError({ ...base, dailyPerGroup: '500', planDailyPerGroup: 0 })).toBeNull()
    expect(scheduleStepError({ ...base, dailyPerGroup: '2000', planDailyPerGroup: 0 })).toBe(
      'Ofertas/dia por grupo: entre 1 e 1000.',
    )
  })
})

describe('autoOffers/helpers — motivo da última execução', () => {
  const last = (status: 'SKIPPED' | 'FAILED' | 'COMPLETED', code: string | null, message = 'erro') => ({
    status,
    scheduledCount: 0,
    startedAt: '2026-11-05T12:00:00.000Z',
    error: code ? { code, message } : null,
  })

  it('mostra a instrução quando falta credencial (Shopee sem App ID + Senha)', () => {
    const result = lastExecutionMessage(
      last('SKIPPED', 'SEARCH_CREDENTIALS_MISSING', 'Conecte a Shopee com App ID e a Senha da API (Plataformas).'),
    )
    expect(result).toEqual({
      tone: 'warning',
      text: 'Conecte a Shopee com App ID e a Senha da API (Plataformas).',
      action: { label: 'Reconectar plataforma', to: '/settings/platforms' },
    })
  })

  it('falha vira tom de erro', () => {
    expect(lastExecutionMessage(last('FAILED', 'PROVIDER_UNAVAILABLE', 'fonte fora do ar'))?.tone).toBe('danger')
  })

  it('cada motivo leva a uma AÇÃO que resolve (credencial, plano, grupos)', () => {
    const missing = lastExecutionMessage(last('SKIPPED', 'SEARCH_CREDENTIALS_MISSING'))
    expect(missing?.action).toEqual({ label: 'Reconectar plataforma', to: '/settings/platforms' })

    const attribution = lastExecutionMessage(last('SKIPPED', 'ATTRIBUTION_MISSING'))
    expect(attribution?.action).toEqual({ label: 'Reconectar plataforma', to: '/settings/platforms' })

    // Credencial recusada (Shopee 10035: App ID sem acesso à API oficial).
    const rejected = lastExecutionMessage(last('SKIPPED', 'SEARCH_CREDENTIALS_REJECTED'))
    expect(rejected?.action).toEqual({ label: 'Reconectar plataforma', to: '/settings/platforms' })

    const plan = lastExecutionMessage(last('SKIPPED', 'CONFIG_EXCEEDS_PLAN'))
    expect(plan?.action).toEqual({ label: 'Ver planos', to: '/planos' })

    const groups = lastExecutionMessage(last('FAILED', 'GROUP_NOT_AVAILABLE'))
    expect(groups?.action).toEqual({ label: 'Ver grupos', to: '/sending-groups' })

    // Erro transitório do provedor não pede ação do cliente.
    expect(lastExecutionMessage(last('SKIPPED', 'SEARCH_PROVIDER_ERROR'))?.action).toBeNull()
  })

  it('sem ofertas no momento (NO_ELIGIBLE_PRODUCTS) não vira aviso', () => {
    expect(lastExecutionMessage(last('SKIPPED', 'NO_ELIGIBLE_PRODUCTS', 'Nenhuma oferta encontrada'))).toBeNull()
  })

  it('execução sem erro não mostra nada', () => {
    expect(lastExecutionMessage(last('COMPLETED', null))).toBeNull()
  })

  // Frequência por plano (23/11/2026, atualizada 01/12/2026): abaixo do piso
  // aparece BLOQUEADO, não some. Plus 30 · Prime 10 · Ultra 2.
  it('buildIntervalOptions marca 2/10/15/20 como bloqueados no Plus (30 min)', () => {
    const options = buildIntervalOptions(30)
    const byValue = new Map(options.map((option) => [option.value, option]))
    expect(byValue.get(2)?.locked).toBe(true)
    expect(byValue.get(2)?.hint).toBe('Plano Ultra')
    expect(byValue.get(10)?.locked).toBe(true)
    expect(byValue.get(10)?.hint).toBe('Plano Prime')
    expect(byValue.get(15)?.locked).toBe(true)
    expect(byValue.get(15)?.hint).toBe('Plano Prime')
    expect(byValue.get(20)?.locked).toBe(true)
    expect(byValue.get(20)?.hint).toBe('Plano superior')
    expect(byValue.get(30)?.locked).toBe(false)
    expect(byValue.get(60)?.locked).toBe(false)
  })

  it('buildIntervalOptions no Prime (10) deixa 10 livre e só 2 bloqueado', () => {
    const options = buildIntervalOptions(10)
    const byValue = new Map(options.map((option) => [option.value, option]))
    expect(byValue.get(2)?.locked).toBe(true)
    expect(byValue.get(10)?.locked).toBe(false)
  })

  it('buildIntervalOptions no Ultra (2) não bloqueia nada', () => {
    expect(buildIntervalOptions(2).some((option) => option.locked)).toBe(false)
  })

  it('rótulo vem do catálogo: o plano MAIS BARATO que libera o intervalo', () => {
    const catalog = [
      { name: 'Essencial', nickname: 'essencial', priceCents: 5900, minSendGapMinutes: 10 },
      { name: 'Prime', nickname: 'prime', priceCents: 2990, minSendGapMinutes: 10 },
      { name: 'Ultra', nickname: 'ultra', priceCents: 6990, minSendGapMinutes: 2 },
    ]
    const byValue = new Map(buildIntervalOptions(30, [], catalog).map((option) => [option.value, option]))
    expect(byValue.get(10)?.hint).toBe('Plano Prime (R$ 29,90/mês)')
    expect(byValue.get(2)?.hint).toBe('Plano Ultra (R$ 69,90/mês)')
  })

  it('intervalo < 5 min exige confirmação explícita do risco', () => {
    const base = {
      windowStart: '08:00',
      windowEnd: '22:00',
      minInterval: 2,
      maxInterval: 5,
      repeatDays: 7,
      dailyPerGroup: '',
      startDate: '',
      endDate: '',
      daysCount: 7,
      minGapMinutes: 2,
    }
    expect(scheduleStepError(base)).toBe(
      'Confirme o aviso de intervalo curto (risco de bloqueio do WhatsApp) antes de salvar.',
    )
    expect(scheduleStepError({ ...base, shortIntervalAck: true })).toBeNull()
  })
})
