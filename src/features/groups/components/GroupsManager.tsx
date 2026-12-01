import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { RefreshCw, Search, Users } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import { isUnlimitedLimit } from '../../../utils/planLimit.ts'

// ============================================================================
// GroupsManager — tabela compartilhada por Grupos de Envio e Grupos de
// Monitoramento (referência: vídeo f_006/f_007): cards de total/limite,
// filtros (status, conta, busca), toggle por linha, sincronizar e paginação.
// ============================================================================

interface GroupsManagerProps {
  mode: 'sending' | 'monitoring'
}

function groupRowState(group: IGroupView, isSending: boolean, accounts: IWhatsappAccountView[] | undefined) {
  return {
    checked: isSending ? group.sendOffers : group.monitoringEnabled,
    account: accounts?.find((a) => a.whatsappAccountId === group.whatsappAccountId),
  }
}

function hasCommunity(group: IGroupView): boolean {
  return Boolean(group.isCommunityAnnouncement || group.communityName)
}

function CommunityTag({ group }: { group: IGroupView }) {
  if (group.isCommunityAnnouncement) {
    const label = group.communityName ? `Avisos · ${group.communityName}` : 'Avisos da comunidade'
    return (
      <>
        <Badge variant="info" className="min-w-0 max-w-full" title={label}>
          <span className="min-w-0 truncate">{label}</span>
        </Badge>
        <span className="shrink-0 text-xs text-muted">só admins postam</span>
      </>
    )
  }

  if (!group.communityName) return null

  return (
    <span className="min-w-0 truncate text-xs text-muted" title={`Comunidade ${group.communityName}`}>
      Comunidade {group.communityName}
    </span>
  )
}

export default function GroupsManager({ mode }: GroupsManagerProps) {
  const queryClient = useQueryClient()
  const isSending = mode === 'sending'

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [accountId, setAccountId] = useState('')
  const [sendOffersFilter, setSendOffersFilter] = useState('')
  const [page, setPage] = useState(1)
  const limit = 10

  const { data: stats } = useQuery({ queryKey: ['group-stats'], queryFn: groupApi.stats })
  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data, isLoading } = useQuery({
    queryKey: ['groups', mode, { search, accountId, sendOffersFilter, page }],
    queryFn: () =>
      groupApi.list({
        page,
        limit,
        ...(search ? { search } : {}),
        ...(accountId ? { whatsappAccountId: accountId } : {}),
        ...(isSending && sendOffersFilter ? { sendOffers: sendOffersFilter === 'true' } : {}),
      }),
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['groups'] })
    void queryClient.invalidateQueries({ queryKey: ['group-stats'] })
  }

  const toggle = useMutation({
    mutationFn: ({ groupId, value }: { groupId: string; value: boolean }) =>
      isSending ? groupApi.setSendOffers(groupId, value) : groupApi.setMonitoring(groupId, value),
    onSuccess: () => {
      invalidate()
      toast.success(isSending ? 'Configuração de envio atualizada.' : 'Monitoramento atualizado.')
    },
    onError: (error) => {
      invalidate()
      toast.error(toApiError(error).message)
    },
  })

  const sync = useMutation({
    mutationFn: (whatsappAccountId: string) => whatsappApi.sync(whatsappAccountId),
    onSuccess: (result) => {
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] })
      toast.success(`Sincronizado: ${result.created} novo(s), ${result.updated} atualizado(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const groups = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const syncTarget = accountId ? accounts?.find((account) => account.whatsappAccountId === accountId) : accounts?.length === 1 ? accounts?.[0] : undefined

  const title = isSending ? 'Grupos de Envio' : 'Grupos de Monitoramento'
  const activeCount = isSending ? (stats?.sendingActive ?? 0) : (stats?.monitoredActive ?? 0)
  const activeLimit = isSending ? (stats?.sendingLimit ?? 0) : (stats?.monitoredLimit ?? 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">
            {isSending
              ? 'Selecione os grupos que podem receber ofertas.'
              : 'Selecione os grupos monitorados (membros e mensagens).'}
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!syncTarget || syncTarget.status !== 'CONNECTED'}
          loading={sync.isPending}
          onClick={() => syncTarget && sync.mutate(syncTarget.whatsappAccountId)}
          title={
            !accounts?.length
              ? 'Conecte uma instância primeiro'
              : !syncTarget
                ? 'Selecione uma conta para sincronizar'
                : `Sincronizar ${syncTarget.instanceName}`
          }
        >
          <RefreshCw className="size-4" aria-hidden />
          Sincronizar
        </Button>
      </div>

      {/* Cards de totais */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 items-center justify-center rounded-lg bg-info text-primary">
            <Users className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-xl font-bold text-ink">{stats?.totalGroups ?? '…'}</p>
            <p className="text-xs text-muted">Total de Grupos</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 items-center justify-center rounded-lg bg-success/10 text-success">
            <Users className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-xl font-bold text-ink">
              {activeCount} / {isUnlimitedLimit(activeLimit) ? '∞' : activeLimit}
            </p>
            <p className="text-xs text-muted">
              {isSending ? 'Grupos Ativos / Limite' : 'Grupos Monitorados / Limite'}
            </p>
          </div>
        </Card>
      </div>

      {/* Filtros */}
      <Card className="flex flex-wrap items-end gap-3 p-4">
        {isSending && (
          <Select
            value={sendOffersFilter}
            onChange={(value) => {
              setPage(1)
              setSendOffersFilter(value)
            }}
            className="w-full sm:w-52"
            aria-label="Filtrar por status de envio"
            options={[
              { value: '', label: 'Todos os Status' },
              { value: 'true', label: 'Enviar Ofertas' },
              { value: 'false', label: 'Não Enviar Ofertas' },
            ]}
          />
        )}
        <Select
          value={accountId}
          onChange={(value) => {
            setPage(1)
            setAccountId(value)
          }}
          className="w-full sm:w-52"
          aria-label="Filtrar por conta WhatsApp"
          options={[
            { value: '', label: 'Todas as Contas' },
            ...(accounts ?? []).map((account) => ({
              value: account.whatsappAccountId,
              label: account.displayName || account.instanceName,
            })),
          ]}
        />
        <div className="min-w-52 flex-1">
          <InputField
            placeholder="Buscar grupo..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                setPage(1)
                setSearch(searchInput.trim())
              }
            }}
            icon={<Search className="size-4" aria-hidden />}
          />
        </div>
        <Button
          onClick={() => {
            setPage(1)
            setSearch(searchInput.trim())
          }}
        >
          Pesquisar
        </Button>
      </Card>

      {/* Tabela */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-10 animate-pulse rounded bg-hover" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center">
            <Users className="size-8 text-muted" aria-hidden />
            <p className="text-sm font-bold text-ink">Nenhum grupo encontrado</p>
            <p className="max-w-sm text-sm text-muted">
              Sincronize os grupos de uma instância WhatsApp conectada para vê-los aqui.
            </p>
          </div>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Nome do Grupo</th>
                  <th className="px-4 py-3 font-semibold">Conta WhatsApp</th>
                  {isSending && <th className="px-4 py-3 font-semibold">Participantes</th>}
                  <th className="px-4 py-3 text-right font-semibold">
                    {isSending ? 'Enviar Ofertas' : 'Monitorar'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group: IGroupView) => {
                  const { checked, account } = groupRowState(group, isSending, accounts)
                  return (
                    <tr key={group.groupId} className="border-b border-line/60 last:border-0 hover:bg-hover/40">
                      <td className="max-w-64 px-4 py-3">
                        <p className="truncate font-medium text-ink" title={group.name}>
                          {group.name}
                        </p>
                        {hasCommunity(group) && (
                          <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                            <CommunityTag group={group} />
                          </div>
                        )}
                        {group.status === 'INACTIVE' && (
                          <span className="text-[11px] font-semibold text-warning">inativo</span>
                        )}
                        {!account && (
                          <span className="text-[11px] font-semibold text-danger">conta removida</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">{group.accountName}</td>
                      {isSending && <td className="px-4 py-3 text-muted">{group.participantCount}</td>}
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <Toggle
                            checked={checked}
                            disabled={toggle.isPending}
                            label={`${isSending ? 'Enviar ofertas' : 'Monitorar'} em ${group.name}`}
                            onChange={(value) => toggle.mutate({ groupId: group.groupId, value })}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <ul className="divide-y divide-line/60 md:hidden">
              {groups.map((group: IGroupView) => {
                const { checked, account } = groupRowState(group, isSending, accounts)
                return (
                  <li key={group.groupId} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink" title={group.name}>
                        {group.name}
                      </p>
                      <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-muted">
                        {hasCommunity(group) && <CommunityTag group={group} />}
                        <span className="min-w-0 truncate">
                          {group.accountName}
                          {isSending && ` · ${group.participantCount} participantes`}
                        </span>
                      </div>
                      {(group.status === 'INACTIVE' || !account) && (
                        <div className="flex flex-wrap gap-x-2">
                          {group.status === 'INACTIVE' && (
                            <span className="text-[11px] font-semibold text-warning">inativo</span>
                          )}
                          {!account && (
                            <span className="text-[11px] font-semibold text-danger">conta removida</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex min-h-11 min-w-11 shrink-0 items-center justify-end">
                      <Toggle
                        checked={checked}
                        disabled={toggle.isPending}
                        label={`${isSending ? 'Enviar ofertas' : 'Monitorar'} em ${group.name}`}
                        onChange={(value) => toggle.mutate({ groupId: group.groupId, value })}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Card>

      {/* Rodapé/paginação */}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            {data.total} resultado(s) · Página {data.page} de {Math.max(data.totalPages, 1)}
          </span>
          {totalPages > 1 && (
            <div className="flex gap-2">
              <Button size="md" variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                Anterior
              </Button>
              <Button
                size="md"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Próximo
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
