import type { JSX } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { renderView, queryByTestId } from '../../../test/render.tsx'
import AutoOfferRow, { AutoOfferList } from '../components/AutoOfferRow.tsx'
import type { IAutoOfferListItem } from '../../../types/autoOffer.ts'

// ============================================================================
// TESTES DE COMPONENTE — AutoOfferRow (linha da lista de automações): estados,
// badges da última execução e ações com callbacks.
// ============================================================================

function rowFixture(overrides: Partial<IAutoOfferListItem> = {}): IAutoOfferListItem {
  return {
    autoOfferId: 'ao-1',
    userId: 'u1',
    name: 'Achadinhos diários',
    enabled: true,
    categories: { canonical: ['eletronicos'], curated: [] },
    marketplaces: [],
    offersPerCategory: 3,
    oneCategoryPerCycle: false,
    criterion: 'discount',
    repeatDays: 7,
    whatsappAccountId: 'acc-1',
    groupIds: ['g1', 'g2'],
    mentionAll: false,
    postToGroupStatus: false,
    templateId: null,
    templateIds: [],
    templateRotation: 'sequence',
    sendFormat: 'image',
    timezone: 'America/Sao_Paulo',
    schedule: {
      startDate: null,
      endDate: null,
      daysOfWeek: [],
      windowStart: '08:00',
      windowEnd: '22:00',
      minIntervalMinutes: 40,
      maxIntervalMinutes: 70,
      dailyPerGroup: null,
    },
    runningSince: null,
    nextRunAt: null,
    pendingCount: 0,
    nextSendAt: null,
    lastRunAt: null,
    runNowRequestedAt: null,
    runNowRequestId: null,
    version: 1,
    createdAt: '',
    updatedAt: '',
    lastExecution: null,
    ...overrides,
  } as IAutoOfferListItem
}

const PROPS = {
  activeCount: 1,
  maxActive: 2,
  togglePending: false,
  clearPending: false,
  removePending: false,
  oneCategoryPending: false,
  onToggle: () => undefined,
  onToggleOneCategory: () => undefined,
  onEdit: () => undefined,
  onClear: () => undefined,
  onDelete: () => undefined,
}

// A linha pode renderizar um `Link` (ação do motivo) → contexto de rota.
function renderRow(ui: JSX.Element) {
  return renderView(<MemoryRouter>{ui}</MemoryRouter>)
}

describe('autoOffers — AutoOfferRow', () => {
  it('mostra resumo (categorias, grupos) e badges de estado/última execução', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferList>
        <AutoOfferRow
          {...PROPS}
          autoOffer={rowFixture({ lastExecution: { status: 'COMPLETED', scheduledCount: 2, startedAt: '', error: null } })}
        />
      </AutoOfferList>,
    )
    expect(container.textContent).toContain('Achadinhos diários')
    expect(container.textContent).toContain('Eletrônicos')
    expect(container.textContent).toContain('2 grupo(s)')
    expect(container.textContent).toContain('Última: concluída (2 agendadas)')
    expect(container.textContent).toContain('Ativa')
    await unmount()
  })

  it('mostra o MOTIVO da última execução (Shopee sem App ID + Senha)', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferList>
        <AutoOfferRow
          {...PROPS}
          autoOffer={rowFixture({
            lastExecution: {
              status: 'SKIPPED',
              scheduledCount: 0,
              startedAt: '',
              error: {
                code: 'SEARCH_CREDENTIALS_MISSING',
                message: 'Conecte a Shopee com App ID e a Senha da API (Plataformas) para as ofertas automáticas buscarem na API oficial.',
              },
            },
          })}
        />
      </AutoOfferList>,
    )
    expect(container.textContent).toContain('Última: pulada')
    expect(queryByTestId(container, 'execution-message')?.textContent).toContain(
      'Conecte a Shopee com App ID e a Senha da API',
    )
    await unmount()
  })

  it('separa a FILA real (próximo envio) da próxima BUSCA', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferList>
        <AutoOfferRow
          {...PROPS}
          autoOffer={rowFixture({
            nextRunAt: '2026-11-25T22:15:00.000Z',
            pendingCount: 8,
            nextSendAt: '2026-11-25T12:30:00.000Z',
          })}
        />
      </AutoOfferList>,
    )
    const line = queryByTestId(container, 'schedule-line')
    // "8 agendadas" sozinho + "Próxima: 19:15" fazia o cliente achar que a
    // automação tinha mudado o horário dele (caso de 25/11/2026).
    expect(line?.textContent).toContain('Fila: 8 mensagens pendentes')
    expect(line?.textContent).toContain('próximo envio')
    expect(line?.textContent).toContain('Próxima busca:')
    await unmount()
  })

  it('motivo acionável: mostra o link que RESOLVE (credencial → Plataformas)', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferList>
        <AutoOfferRow
          {...PROPS}
          autoOffer={rowFixture({
            lastExecution: {
              status: 'SKIPPED',
              scheduledCount: 0,
              startedAt: '',
              error: {
                code: 'SEARCH_CREDENTIALS_MISSING',
                message: 'Conecte a Shopee com App ID e a Senha da API (Plataformas).',
              },
            },
          })}
        />
      </AutoOfferList>,
    )
    const action = queryByTestId(container, 'execution-action')
    expect(action?.textContent).toBe('Reconectar plataforma')
    expect(action?.getAttribute('href')).toBe('/settings/platforms')
    await unmount()
  })

  it('sem ofertas no momento não polui a linha com aviso', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferList>
        <AutoOfferRow
          {...PROPS}
          autoOffer={rowFixture({
            lastExecution: {
              status: 'SKIPPED',
              scheduledCount: 0,
              startedAt: '',
              error: { code: 'NO_ELIGIBLE_PRODUCTS', message: 'Nenhuma oferta encontrada' },
            },
          })}
        />
      </AutoOfferList>,
    )
    expect(queryByTestId(container, 'execution-message')).toBeNull()
    await unmount()
  })

  it('ação: toggle chega ao pai', async () => {
    const onToggle = vi.fn()
    const { container, unmount } = await renderRow(
      <AutoOfferRow {...PROPS} autoOffer={rowFixture()} onToggle={onToggle} />,
    )
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle).not.toBeNull()
    toggle.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onToggle).toHaveBeenCalledWith(false)
    await unmount()
  })

  it('switch "1 nicho por rodada" da automação existente avisa o pai', async () => {
    const onToggleOneCategory = vi.fn()
    const { container, unmount } = await renderRow(
      <AutoOfferRow {...PROPS} autoOffer={rowFixture()} onToggleOneCategory={onToggleOneCategory} />,
    )
    const toggles = container.querySelectorAll('[role="switch"]')
    expect(toggles.length).toBe(2)
    ;(toggles[1] as HTMLButtonElement).click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onToggleOneCategory).toHaveBeenCalledWith(true)
    await unmount()
  })

  it('pedido manual recente: badge "Preparando disparo…"', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferRow
        {...PROPS}
        autoOffer={rowFixture({ runNowRequestedAt: new Date().toISOString(), runNowRequestId: 'r1' })}
      />,
    )
    expect(container.textContent).toContain('Preparando disparo…')
    await unmount()
  })

  it('desativada + teto atingido: toggle desabilitado; badge Inativa', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferRow {...PROPS} activeCount={2} maxActive={2} autoOffer={rowFixture({ enabled: false })} />,
    )
    expect((queryByTestId(container, 'delete:ao-1') as HTMLButtonElement).disabled).toBe(false)
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle.disabled).toBe(true)
    expect(toggle.getAttribute('title')).toContain('não é limite de envios por grupo')
    const badge = [...container.querySelectorAll('span')].some((el) => el.textContent === 'Inativa')
    expect(badge).toBe(true)
    await unmount()
  })

  it('a lista mostra quando a automação usa prévia do link', async () => {
    const { container, unmount } = await renderView(
      <AutoOfferList>
        <AutoOfferRow {...PROPS} autoOffer={rowFixture({ sendFormat: 'link_preview' })} />
      </AutoOfferList>,
    )

    expect(container.textContent).toContain('prévia do link')
    const messageButton = container.querySelector<HTMLButtonElement>('button[aria-label="Mensagem de Achadinhos diários"]')
    expect(messageButton?.title).toBe('Mensagem')
    await unmount()
  })

  it('não mostra "teto de ativas atingido" na linha mesmo com o limite cheio', async () => {
    const { container, unmount } = await renderRow(
      <AutoOfferRow {...PROPS} activeCount={2} maxActive={2} autoOffer={rowFixture({ enabled: true })} />,
    )
    expect(container.textContent).not.toContain('teto de ativas atingido')
    await unmount()
  })
})
