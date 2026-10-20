import { describe, it, expect, vi } from 'vitest'
import { renderView, click, queryByTestId } from '../../../test/render.tsx'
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
    criterion: 'discount',
    repeatDays: 7,
    whatsappAccountId: 'acc-1',
    groupIds: ['g1', 'g2'],
    templateId: null,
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
  runPending: false,
  clearPending: false,
  removePending: false,
  onToggle: () => undefined,
  onRun: () => undefined,
  onClear: () => undefined,
  onDelete: () => undefined,
}

describe('autoOffers — AutoOfferRow', () => {
  it('mostra resumo (categorias, grupos) e badges de estado/última execução', async () => {
    const { container, unmount } = await renderView(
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

  it('ações: "Executar agora" chega ao pai; toggle também', async () => {
    const onRun = vi.fn()
    const onToggle = vi.fn()
    const { container, unmount } = await renderView(
      <AutoOfferRow {...PROPS} autoOffer={rowFixture()} onRun={onRun} onToggle={onToggle} />,
    )
    const run = queryByTestId(container, 'run:ao-1') as HTMLButtonElement
    expect(run.disabled).toBe(false)
    await click(run)
    expect(onRun).toHaveBeenCalledTimes(1)

    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle).not.toBeNull()
    toggle.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onToggle).toHaveBeenCalledWith(false)
    await unmount()
  })

  it('pedido manual recente: badge "Preparando disparo…" e Executar desabilitado', async () => {
    const { container, unmount } = await renderView(
      <AutoOfferRow
        {...PROPS}
        autoOffer={rowFixture({ runNowRequestedAt: new Date().toISOString(), runNowRequestId: 'r1' })}
      />,
    )
    expect(container.textContent).toContain('Preparando disparo…')
    expect((queryByTestId(container, 'run:ao-1') as HTMLButtonElement).disabled).toBe(true)
    await unmount()
  })

  it('pedido manual antigo: badge "Disparo pendente" e Executar liberado', async () => {
    const { container, unmount } = await renderView(
      <AutoOfferRow
        {...PROPS}
        runExpired
        autoOffer={rowFixture({
          runNowRequestedAt: new Date(Date.now() - 31 * 60_000).toISOString(),
          runNowRequestId: 'r1',
        })}
      />,
    )
    expect(container.textContent).toContain('Disparo pendente')
    expect((queryByTestId(container, 'run:ao-1') as HTMLButtonElement).disabled).toBe(false)
    await unmount()
  })

  it('desativada + teto atingido: toggle e "Executar" desabilitados; badge Inativa', async () => {
    const { container, unmount } = await renderView(
      <AutoOfferRow {...PROPS} activeCount={2} maxActive={2} autoOffer={rowFixture({ enabled: false })} />,
    )
    expect((queryByTestId(container, 'run:ao-1') as HTMLButtonElement).disabled).toBe(true)
    expect((queryByTestId(container, 'delete:ao-1') as HTMLButtonElement).disabled).toBe(false)
    const toggle = container.querySelector('[role="switch"]') as HTMLButtonElement
    expect(toggle.disabled).toBe(true)
    const badge = [...container.querySelectorAll('span')].some((el) => el.textContent === 'Inativa')
    expect(badge).toBe(true)
    await unmount()
  })
})
