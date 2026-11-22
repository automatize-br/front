import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { pollApi } from '../../../services/pollApi.ts'
import PollResults from './PollResults.tsx'
import type { IPollResults, IPollSummary } from '../../../types/poll.ts'

vi.mock('../../../services/pollApi.ts', () => ({
  pollApi: { list: vi.fn(), results: vi.fn(), remove: vi.fn() },
}))

const sentSummary: IPollSummary = {
  messageId: 'poll-1',
  question: 'Qual oferta?',
  choices: ['Opção A', 'Opção B'],
  selectableCount: 1,
  status: 'SENT',
  scheduledAt: null,
  createdAt: new Date(2026, 10, 11, 14, 30).toISOString(),
  accountName: 'Conta 1',
  groupsCount: 2,
  sentGroups: 2,
  totalVoters: 4,
  totals: [
    { choice: 'Opção A', votes: 3 },
    { choice: 'Opção B', votes: 1 },
  ],
}

const scheduledSummary: IPollSummary = {
  messageId: 'poll-2',
  question: 'Próxima enquete',
  choices: ['Sim', 'Não'],
  selectableCount: 1,
  status: 'SCHEDULED',
  scheduledAt: new Date(2026, 10, 12, 9, 0).toISOString(),
  createdAt: new Date(2026, 10, 11, 15, 0).toISOString(),
  accountName: 'Conta 1',
  groupsCount: 2,
  sentGroups: 0,
  totalVoters: 0,
  totals: [
    { choice: 'Sim', votes: 0 },
    { choice: 'Não', votes: 0 },
  ],
}

const sentResults: IPollResults = {
  ...sentSummary,
  groups: [
    {
      groupId: 'group-1',
      groupName: 'Grupo Alpha',
      executionStatus: 'SENT',
      totalVoters: 2,
      totals: [
        { choice: 'Opção A', votes: 2 },
        { choice: 'Opção B', votes: 0 },
      ],
    },
    {
      groupId: 'group-2',
      groupName: 'Grupo Beta',
      executionStatus: 'SENT',
      totalVoters: 2,
      totals: [
        { choice: 'Opção A', votes: 1 },
        { choice: 'Opção B', votes: 1 },
      ],
    },
  ],
}

const scheduledResults: IPollResults = {
  ...scheduledSummary,
  groups: [
    {
      groupId: 'group-1',
      groupName: 'Grupo Alpha',
      executionStatus: 'PENDING',
      totalVoters: 0,
      totals: [
        { choice: 'Sim', votes: 0 },
        { choice: 'Não', votes: 0 },
      ],
    },
  ],
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderResults(
  selectedId = 'poll-1',
): Promise<{
  container: HTMLElement
  unmount: () => void
  onSelect: ReturnType<typeof vi.fn>
  onCreate: ReturnType<typeof vi.fn>
}> {
  const onSelect = vi.fn()
  const onCreate = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { container, unmount } = await renderView(
    <QueryClientProvider client={client}>
      <PollResults selectedId={selectedId} onSelect={onSelect} onCreate={onCreate} />
    </QueryClientProvider>,
  )
  return { container, unmount, onSelect, onCreate }
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}

function selectTrigger(container: HTMLElement, label: string): HTMLButtonElement {
  const trigger = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!trigger) throw new Error(`Select não encontrado: ${label}`)
  return trigger
}

function selectOption(container: HTMLElement, label: string): HTMLElement {
  const option = [...container.querySelectorAll<HTMLElement>('[role="option"]')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!option) throw new Error(`Opção não encontrada: ${label}`)
  return option
}

function resultRow(container: HTMLElement, choice: string): HTMLElement {
  const row = [...container.querySelectorAll<HTMLElement>('li')].find((item) =>
    item.textContent?.includes(choice),
  )
  if (!row) throw new Error(`Linha não encontrada: ${choice}`)
  return row
}

describe('polls — PollResults', () => {
  beforeEach(() => {
    vi.mocked(pollApi.list).mockReset()
    vi.mocked(pollApi.results).mockReset()
    vi.mocked(pollApi.remove).mockReset()
    vi.mocked(pollApi.remove).mockResolvedValue({ deleted: true, cancelled: false })

    vi.mocked(pollApi.list).mockResolvedValue([sentSummary, scheduledSummary])
    vi.mocked(pollApi.results).mockImplementation(async (messageId) =>
      messageId === 'poll-2' ? scheduledResults : sentResults,
    )
  })

  it('lista enquetes com os badges de status', async () => {
    const { container, unmount } = await renderResults()
    await flush()

    const text = container.textContent ?? ''
    expect(text).toContain('Qual oferta?')
    expect(text).toContain('Próxima enquete')
    expect(text).toContain('Enviada')
    expect(text).toContain('Agendada')
    expect(text).toContain('4 votantes')
    expect(text).toContain('2 grupos')
    await unmount()
  })

  it('seleciona a primeira enquete automaticamente', async () => {
    const { unmount, onSelect } = await renderResults('')
    await flush()

    expect(onSelect).toHaveBeenCalledWith('poll-1')
    await unmount()
  })

  it('mostra votos somados, porcentagens e a mais votada', async () => {
    const { container, unmount } = await renderResults()
    await flush()

    const first = resultRow(container, 'Opção A')
    const second = resultRow(container, 'Opção B')

    expect(first.textContent).toContain('3 votos · 75%')
    expect(first.textContent).toContain('Mais votada')
    expect(second.textContent).toContain('1 voto · 25%')
    expect(second.textContent).not.toContain('Mais votada')
    expect(container.textContent).toContain('4 pessoas votaram')
    await unmount()
  })

  it('filtra os votos por grupo', async () => {
    const { container, unmount } = await renderResults()
    await flush()

    await click(selectTrigger(container, 'Filtrar por grupo'))
    await click(selectOption(container, 'Grupo Alpha'))

    const first = resultRow(container, 'Opção A')
    const second = resultRow(container, 'Opção B')
    expect(first.textContent).toContain('2 votos · 100%')
    expect(second.textContent).toContain('0 votos · 0%')
    expect(container.textContent).toContain('2 pessoas votaram')
    await unmount()
  })

  it('mostra aviso quando a enquete ainda não foi enviada', async () => {
    const { container, unmount } = await renderResults('poll-2')
    await flush()

    expect(container.textContent).toContain('Esta enquete ainda não foi enviada.')
    await unmount()
  })

  it('mostra o estado vazio e chama onCreate', async () => {
    vi.mocked(pollApi.list).mockResolvedValue([])
    const { container, unmount, onCreate } = await renderResults()
    await flush()

    expect(container.textContent).toContain('Nenhuma enquete enviada ainda')
    expect(container.textContent).not.toContain('Enquetes enviadas')

    const create = [...container.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Criar enquete'),
    )
    if (!create) throw new Error('Botão Criar enquete não encontrado')
    await click(create)
    expect(onCreate).toHaveBeenCalledTimes(1)
    await unmount()
  })

  // Pedido do dono (22/11/2026): poder EXCLUIR a enquete da lista.
  function deleteButton(container: HTMLElement, question: string): HTMLButtonElement {
    const button = container.querySelector<HTMLButtonElement>(`button[aria-label="Excluir enquete ${question}"]`)
    if (!button) throw new Error(`Botão de excluir não encontrado: ${question}`)
    return button
  }

  it('exclui a enquete escolhida depois da confirmação', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { container, unmount } = await renderResults()
    await flush()

    await click(deleteButton(container, 'Qual oferta?'))

    expect(pollApi.remove).toHaveBeenCalledWith('poll-1')
    await unmount()
    confirmSpy.mockRestore()
  })

  it('não exclui quando o usuário cancela a confirmação', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { container, unmount } = await renderResults()
    await flush()

    await click(deleteButton(container, 'Qual oferta?'))

    expect(pollApi.remove).not.toHaveBeenCalled()
    await unmount()
    confirmSpy.mockRestore()
  })
})
