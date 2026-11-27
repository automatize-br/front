import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import GroupsManager from './GroupsManager.tsx'
import type { IGroupView } from '../../../types/whatsapp.ts'

vi.mock('../../../services/whatsappApi.ts', () => ({
  whatsappApi: { listAccounts: vi.fn(), sync: vi.fn() },
  groupApi: {
    stats: vi.fn(),
    list: vi.fn(),
    setSendOffers: vi.fn(),
    setMonitoring: vi.fn(),
  },
}))

const baseGroup: IGroupView = {
  groupId: 'group-1',
  name: 'Grupo Alpha',
  externalGroupId: 'external-1',
  participantCount: 120,
  status: 'ACTIVE',
  sendOffers: true,
  segmentId: null,
  whatsappAccountId: 'account-1',
  accountName: 'Conta 1',
  monitoringEnabled: false,
  monitoringConfig: null,
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderManager(groups: IGroupView[]): Promise<{ container: HTMLElement; unmount: () => void }> {
  vi.mocked(groupApi.list).mockResolvedValue({
    items: groups,
    total: groups.length,
    page: 1,
    limit: 10,
    totalPages: 1,
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderView(
    <QueryClientProvider client={client}>
      <GroupsManager mode="sending" />
    </QueryClientProvider>,
  )
}

describe('GroupsManager', () => {
  beforeEach(() => {
    vi.mocked(whatsappApi.listAccounts).mockReset()
    vi.mocked(groupApi.stats).mockReset()
    vi.mocked(groupApi.list).mockReset()

    vi.mocked(whatsappApi.listAccounts).mockResolvedValue([])
    vi.mocked(groupApi.stats).mockResolvedValue({
      totalGroups: 1,
      sendingActive: 1,
      sendingLimit: 10,
      monitoredActive: 0,
      monitoredLimit: 0,
    })
  })

  it('grupo de avisos de comunidade aparece com o nome da comunidade', async () => {
    const { container, unmount } = await renderManager([
      {
        ...baseGroup,
        name: 'Avisos da Comunidade',
        communityName: 'Comunidade Alpha',
        isCommunityAnnouncement: true,
      },
    ])
    await flush()

    expect(container.textContent).toContain('Avisos · Comunidade Alpha')
    expect(container.textContent).toContain('só admins postam')
    await unmount()
  })

  it('subgrupo de comunidade mostra o nome da comunidade', async () => {
    const { container, unmount } = await renderManager([
      {
        ...baseGroup,
        communityName: 'Ofertas do Bairro',
        isCommunityAnnouncement: false,
      },
    ])
    await flush()

    expect(container.textContent).toContain('Comunidade Ofertas do Bairro')
    expect(container.textContent).not.toContain('só admins postam')
    await unmount()
  })
})
