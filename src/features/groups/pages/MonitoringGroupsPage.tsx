import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { HelpCircle, Info, Radio, RefreshCw, Search, Settings2, Users } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import CapturedOffersPanel from '../components/CapturedOffersPanel.tsx'
import MonitoringConfigSheet from '../components/MonitoringConfigSheet.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { formatPlanLimit, isUnlimitedLimit } from '../../../utils/planLimit.ts'
import type { IGroupView } from '../../../types/whatsapp.ts'

const RELATIVE_TIME = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'always' })

const TABS = [
  { id: 'groups', label: 'Grupos' },
  { id: 'captures', label: 'Ofertas capturadas' },
]

function lastCapturedLabel(value: string | null): string {
  if (!value) return 'Nenhuma oferta capturada'
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return 'Nenhuma oferta capturada'
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000))
  if (minutes < 60) return `Última oferta ${RELATIVE_TIME.format(-minutes, 'minute')}`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Última oferta ${RELATIVE_TIME.format(-hours, 'hour')}`
  return `Última oferta ${RELATIVE_TIME.format(-Math.floor(hours / 24), 'day')}`
}

function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export default function MonitoringGroupsPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState('')
  const search = useDebounced(searchInput)
  const [accountId, setAccountId] = useState('')
  const [monitoring, setMonitoring] = useState<'' | 'active' | 'inactive'>('')
  const [page, setPage] = useState(1)
  const [configGroup, setConfigGroup] = useState<IGroupView | null>(null)
  const [howItWorksOpen, setHowItWorksOpen] = useState(false)
  const limit = 10

  const { data: stats } = useQuery({ queryKey: ['group-stats'], queryFn: groupApi.stats })
  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data, isLoading } = useQuery({
    queryKey: ['groups', 'monitoring', { search, accountId, monitoring, page }],
    queryFn: () =>
      groupApi.list({
        page,
        limit,
        ...(search ? { search } : {}),
        ...(accountId ? { whatsappAccountId: accountId } : {}),
        ...(monitoring ? { monitoring } : {}),
      }),
  })

  const groups = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const syncTarget = accountId
    ? accounts?.find((account) => account.whatsappAccountId === accountId)
    : accounts?.length === 1
      ? accounts?.[0]
      : undefined
  // Limite "sem teto" (9999) não mostra barra de progresso nem porcentagem.
  const monitoredUnlimited = isUnlimitedLimit(stats?.monitoredLimit)
  const monitoredPercentage =
    stats && !monitoredUnlimited && stats.monitoredLimit > 0
      ? Math.min(100, Math.round((stats.monitoredActive / stats.monitoredLimit) * 100))
      : 0
  const activeTab = searchParams.get('aba') === 'capturas' ? 'captures' : 'groups'
  const { data: captureGroupOptions } = useQuery({
    queryKey: ['groups', 'monitoring', 'capture-options'],
    queryFn: () => groupApi.list({ limit: 200 }),
    enabled: activeTab === 'captures',
  })
  const monitoredGroups = (captureGroupOptions?.items ?? []).filter((group) => group.monitoringConfig?.autoOfferId)
  const captureGroupId = searchParams.get('grupo') ?? ''

  function changeTab(tabId: string) {
    const params = new URLSearchParams(searchParams)
    if (tabId === 'captures') {
      params.set('aba', 'capturas')
    } else {
      params.delete('aba')
      params.delete('grupo')
    }
    setSearchParams(params, { replace: true })
  }

  function openCaptures(groupId: string) {
    const params = new URLSearchParams(searchParams)
    params.set('aba', 'capturas')
    params.set('grupo', groupId)
    setSearchParams(params, { replace: true })
  }

  function changeCaptureGroup(groupId: string) {
    const params = new URLSearchParams(searchParams)
    params.set('aba', 'capturas')
    if (groupId) params.set('grupo', groupId)
    else params.delete('grupo')
    setSearchParams(params, { replace: true })
  }

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['groups'] })
    void queryClient.invalidateQueries({ queryKey: ['group-stats'] })
  }

  const sync = useMutation({
    mutationFn: (whatsappAccountId: string) => whatsappApi.sync(whatsappAccountId),
    onSuccess: (result) => {
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] })
      toast.success(`Sincronizado: ${result.created} novo(s), ${result.updated} atualizado(s).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggle = useMutation({
    mutationFn: ({ group, value }: { group: IGroupView; value: boolean }) =>
      groupApi.setMonitoring(group.groupId, value),
    onSuccess: () => {
      invalidate()
      toast.success('Monitoramento atualizado.')
    },
    onError: (error, { group }) => {
      invalidate()
      const apiError = toApiError(error)
      if (apiError.code === 'MONITORING_NOT_CONFIGURED') {
        setConfigGroup(group)
        toast.info('Configure o grupo antes de ativar a captura.')
        return
      }
      toast.error(apiError.message)
    },
  })

  function handleToggle(group: IGroupView, value: boolean) {
    if (value && !group.monitoringConfig?.autoOfferId) {
      setConfigGroup(group)
      toast.info('Configure o grupo antes de ativar a captura.')
      return
    }
    toggle.mutate({ group, value })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Copiador de Ofertas</h1>
          <p className="mt-1 text-sm text-muted">
            Capture ofertas dos grupos e prepare tudo com seu link de afiliado.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            className="h-11 flex-1 whitespace-nowrap sm:h-10 sm:flex-none"
            onClick={() => setHowItWorksOpen(true)}
          >
            <HelpCircle className="size-4" aria-hidden />
            Como funciona
          </Button>
          <Button
            variant="outline"
            className="h-11 flex-1 whitespace-nowrap sm:h-10 sm:flex-none"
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
            Sincronizar grupos
          </Button>
        </div>
      </div>

      <Tabs tabs={TABS} active={activeTab} onChange={changeTab} />

      {activeTab === 'captures' ? (
        <CapturedOffersPanel
          groups={monitoredGroups}
          groupId={captureGroupId}
          onGroupChange={changeCaptureGroup}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex items-center gap-3 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Users className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-medium text-muted">Grupos disponíveis</p>
                <p className="text-2xl font-bold text-ink">{stats?.totalGroups ?? '…'}</p>
                <p className="text-xs text-muted">Nas conexões conectadas</p>
              </div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Radio className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted">Vagas de monitoramento</p>
                <p className="text-2xl font-bold text-ink">
                  {stats
                    ? monitoredUnlimited
                      ? `${stats.monitoredActive} monitorado(s) · sem limite`
                      : `${stats.monitoredActive} de ${formatPlanLimit(stats.monitoredLimit)}`
                    : '…'}
                </p>
                {!monitoredUnlimited && (
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 min-w-0 flex-1 rounded-full bg-hover">
                      <div className="h-1.5 rounded-full bg-primary" style={{ width: `${monitoredPercentage}%` }} />
                    </div>
                    <span className="text-xs text-muted">{monitoredPercentage}%</span>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p className="text-sm text-ink">
              As ofertas são refeitas com seu template e seu link de afiliado. O envio segue a Oferta automática
              escolhida.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <InputField
                placeholder="Buscar grupo…"
                value={searchInput}
                onChange={(event) => {
                  setPage(1)
                  setSearchInput(event.target.value)
                }}
                icon={<Search className="size-4" aria-hidden />}
                aria-label="Buscar grupo"
              />
            </div>
            <Select
              value={accountId}
              onChange={(value) => {
                setPage(1)
                setAccountId(value)
              }}
              className="w-full sm:w-60"
              aria-label="Filtrar por conexão"
              options={[
                { value: '', label: 'Todas as conexões' },
                ...(accounts ?? []).map((account) => ({
                  value: account.whatsappAccountId,
                  label: account.displayName || account.instanceName,
                })),
              ]}
            />
            <Select
              value={monitoring}
              onChange={(value) => {
                setPage(1)
                setMonitoring(value as '' | 'active' | 'inactive')
              }}
              className="w-full sm:w-48"
              aria-label="Filtrar por captura"
              options={[
                { value: '', label: 'Todas as capturas' },
                { value: 'active', label: 'Captura ativa' },
                { value: 'inactive', label: 'Captura desativada' },
              ]}
            />
          </div>

          <Card className="overflow-hidden">
            {isLoading ? (
              <div className="space-y-2 p-6">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-10" />
                ))}
              </div>
            ) : groups.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Radio}
                  title="Nenhum grupo encontrado"
                  description="Conecte um WhatsApp e sincronize os grupos que você participa."
                />
              </div>
            ) : (
              <Table className="min-w-[880px]">
                <thead>
                  <tr className={`${tableHeadClass} bg-canvas/60`}>
                    <th className="px-4 py-3 font-semibold">Grupo de origem</th>
                    <th className="px-4 py-3 font-semibold">Conexão</th>
                    <th className="px-4 py-3 font-semibold">Captura</th>
                    <th className="px-4 py-3 font-semibold">Automação de destino</th>
                    <th className="px-4 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => {
                    const account = accounts?.find(
                      (item) => item.whatsappAccountId === group.whatsappAccountId,
                    )
                    const togglingThisRow = toggle.isPending && toggle.variables?.group.groupId === group.groupId
                    return (
                      <tr key={group.groupId} className={`${tableRowClass} hover:bg-hover/40`}>
                        <td className="max-w-64 px-4 py-3">
                          <p className="truncate font-semibold text-ink" title={group.name}>
                            {group.name}
                          </p>
                          <p className="text-xs text-muted">
                            {lastCapturedLabel(group.monitoringConfig?.lastCapturedAt ?? null)}
                            {group.monitoringConfig?.lastCapturedAt ? (
                              <>
                                {' · '}
                                <button
                                  type="button"
                                  onClick={() => openCaptures(group.groupId)}
                                  className="font-medium text-primary hover:underline"
                                >
                                  Ver ofertas
                                </button>
                              </>
                            ) : null}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-ink">{group.accountName}</p>
                          <p
                            className={`text-xs ${
                              account?.status === 'CONNECTED' ? 'text-success' : 'text-muted'
                            }`}
                          >
                            {account?.status === 'CONNECTED' ? 'Conectada' : 'Desconectada'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Toggle
                              checked={group.monitoringEnabled}
                              disabled={togglingThisRow}
                              label={`Captura em ${group.name}`}
                              onChange={(value) => handleToggle(group, value)}
                            />
                            <span className={`text-sm ${group.monitoringEnabled ? 'text-ink' : 'text-muted'}`}>
                              {group.monitoringEnabled ? 'Ativa' : 'Desativada'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={group.monitoringConfig?.autoOfferName ? 'text-ink' : 'text-muted'}>
                            {group.monitoringConfig?.autoOfferName ?? 'Não configurada'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="outline"
                            className="h-11 whitespace-nowrap sm:h-10"
                            onClick={() => setConfigGroup(group)}
                          >
                            <Settings2 className="size-4" aria-hidden />
                            Configurar
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            )}
          </Card>

          {data && (
            <div className="flex items-center justify-between text-sm text-muted">
              <span>{data.total} grupo(s)</span>
              {totalPages > 1 && (
                <div className="flex gap-2">
                  <Button
                    size="md"
                    variant="outline"
                    className="h-11 sm:h-10"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    Anterior
                  </Button>
                  <Button
                    size="md"
                    variant="outline"
                    className="h-11 sm:h-10"
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Próximo
                  </Button>
                </div>
              )}
            </div>
          )}

          {configGroup && (
            <MonitoringConfigSheet
              key={configGroup.groupId}
              group={configGroup}
              open
              onClose={() => setConfigGroup(null)}
            />
          )}
        </>
      )}

      <Modal open={howItWorksOpen} title="Como funciona" onClose={() => setHowItWorksOpen(false)}>
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted">
          <li>Alguém posta uma oferta num grupo que você monitora.</li>
          <li>A Vupia confere as lojas e as palavras que você escolheu e ignora produtos repetidos.</li>
          <li>
            A oferta é refeita com o seu link de afiliado e o seu template; links, assinaturas e chamadas de outras
            pessoas não são copiados.
          </li>
          <li>Ela entra na fila da Oferta automática escolhida e sai nos horários e grupos dela.</li>
        </ol>
      </Modal>
    </div>
  )
}
