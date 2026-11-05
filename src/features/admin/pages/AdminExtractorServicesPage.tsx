import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Pencil, Plus, RefreshCw, Server, Trash2 } from 'lucide-react'

import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type {
  IAdminExtractorInstance,
  IAdminExtractorService,
  IAdminExtractorServiceInput,
} from '../../../types/admin.ts'

// ============================================================================
// Serviços de extração (ADMIN) — cadastro dos workers do pool.
//
// O cadastro (URL/DNS, chave, habilitado) fica no banco da API; o STATUS em
// tempo real vem do heartbeat de cada worker (tb_aiextractorinstances).
// Desabilitar um serviço o tira da seleção/allowlist em até 30 s.
// ============================================================================

type ObservedStatus = IAdminExtractorInstance['observedStatus']

const STATUS_LABELS: Record<ObservedStatus, string> = {
  online: 'Online',
  offline: 'Offline',
  draining: 'Drenando',
  unknown: 'Sem contato',
}

const STATUS_BADGE: Record<ObservedStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  online: 'success',
  draining: 'warning',
  offline: 'danger',
  unknown: 'neutral',
}

interface ServiceForm {
  name: string
  url: string
  keyEnv: string
  notes: string
  enabled: boolean
}

const EMPTY_FORM: ServiceForm = { name: '', url: '', keyEnv: '', notes: '', enabled: true }

function normalizeUrl(raw: string): string {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '').replace(/\.$/, '')
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function heartbeatAge(iso: string | null | undefined): string {
  if (!iso) return 'sem heartbeat'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'sem heartbeat'
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) return `há ${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `há ${minutes}min`
  return `há ${Math.round(minutes / 60)}h`
}

export default function AdminExtractorServicesPage() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<IAdminExtractorService | null>(null)
  const [removing, setRemoving] = useState<IAdminExtractorService | null>(null)
  const [form, setForm] = useState<ServiceForm>(EMPTY_FORM)

  const servicesQuery = useQuery({
    queryKey: ['admin', 'extractor-services'],
    queryFn: () => adminApi.listExtractorServices(),
    refetchInterval: 30_000,
  })

  const instancesQuery = useQuery({
    queryKey: ['admin', 'extractor-instances'],
    queryFn: () => adminApi.listExtractorInstances(),
    refetchInterval: 15_000,
  })

  const services = useMemo(() => servicesQuery.data ?? [], [servicesQuery.data])
  const instances = useMemo(() => instancesQuery.data ?? [], [instancesQuery.data])
  const instanceByUrl = useMemo(() => {
    const map = new Map<string, IAdminExtractorInstance>()
    for (const instance of instances) map.set(normalizeUrl(instance.dns), instance)
    return map
  }, [instances])

  const onlineCount = useMemo(
    () => services.filter((service) => instanceByUrl.get(normalizeUrl(service.url))?.observedStatus === 'online').length,
    [services, instanceByUrl],
  )

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'extractor-services'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'extractor-instances'] })
  }

  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const createService = useMutation({
    mutationFn: (input: IAdminExtractorServiceInput) => adminApi.createExtractorService(input),
    onSuccess: () => {
      invalidate()
      closeModal()
      toast.success('Serviço cadastrado.')
    },
    onError,
  })

  const updateService = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<IAdminExtractorServiceInput> }) =>
      adminApi.updateExtractorService(id, patch),
    onSuccess: () => {
      invalidate()
      closeModal()
      toast.success('Serviço atualizado.')
    },
    onError,
  })

  const toggleEnabled = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      adminApi.updateExtractorService(id, { enabled }),
    onSuccess: () => {
      invalidate()
      toast.success('Serviço atualizado.')
    },
    onError,
  })

  const removeService = useMutation({
    mutationFn: (id: string) => adminApi.removeExtractorService(id),
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Serviço removido.')
    },
    onError,
  })

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  function openEdit(service: IAdminExtractorService) {
    setEditing(service)
    setForm({
      name: service.name,
      url: service.url,
      keyEnv: service.keyEnv,
      notes: service.notes,
      enabled: service.enabled,
    })
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditing(null)
  }

  function save() {
    const url = normalizeUrl(form.url)
    if (url === '') {
      toast.error('Informe a URL/DNS do serviço.')
      return
    }
    if (url.includes('/')) {
      toast.error('Use apenas host:porta/DNS (sem caminho).')
      return
    }
    const input: IAdminExtractorServiceInput = {
      url,
      name: form.name.trim(),
      keyEnv: form.keyEnv.trim(),
      notes: form.notes.trim(),
      enabled: form.enabled,
    }
    if (editing) updateService.mutate({ id: editing.serviceId, patch: input })
    else createService.mutate(input)
  }

  const saving = createService.isPending || updateService.isPending
  const loading = servicesQuery.isLoading || instancesQuery.isLoading
  const failed = servicesQuery.isError || instancesQuery.isError

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Serviços de extração</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-muted">
            Cadastre as URLs/DNS dos workers do pool. Eles buscam e extraem as ofertas; a API só coordena. O status
            (online/offline, CPU e capacidade) vem do heartbeat de cada serviço.
          </p>
          <p className="mt-2 text-xs text-muted">
            {services.length} serviço(s) · {services.filter((service) => service.enabled).length} habilitado(s) ·{' '}
            <span className="font-semibold text-ink">{onlineCount} online</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              invalidate()
            }}
          >
            <RefreshCw className="mr-1.5 size-4" aria-hidden />
            Atualizar
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 size-4" aria-hidden />
            Novo serviço
          </Button>
        </div>
      </Card>

      <Card className="p-4">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : failed ? (
          <EmptyState
            icon={Server}
            title="Não foi possível carregar os serviços"
            description="Tente novamente em instantes."
          />
        ) : services.length === 0 ? (
          <EmptyState
            icon={Server}
            title="Nenhum serviço cadastrado"
            description="Cadastre o primeiro worker do pool para começar."
            action={<Button onClick={openCreate}>Novo serviço</Button>}
          />
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-2 pr-4 text-left">Serviço</th>
                <th className="py-2 pr-4 text-left">Status</th>
                <th className="py-2 pr-4 text-left">Carga</th>
                <th className="py-2 pr-4 text-left">Capabilities</th>
                <th className="py-2 pr-4 text-left">Habilitado</th>
                <th className="py-2 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => {
                const instance = instanceByUrl.get(normalizeUrl(service.url))
                const status: ObservedStatus = instance?.observedStatus ?? 'unknown'
                return (
                  <tr key={service.serviceId} className={tableRowClass}>
                    <td className={tableCellClass}>
                      <div className="flex flex-col">
                        <span className="font-medium text-ink">{service.name || service.url}</span>
                        <span className="text-[11px] text-muted">{service.url}</span>
                        {service.keyEnv ? (
                          <span className="text-[11px] text-muted">chave: {service.keyEnv}</span>
                        ) : null}
                        {service.notes ? <span className="text-[11px] text-muted">{service.notes}</span> : null}
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <Badge variant={STATUS_BADGE[status]}>{STATUS_LABELS[status]}</Badge>
                      <p className="mt-1 text-[11px] text-muted">
                        {instance ? `heartbeat ${heartbeatAge(instance.lastHeartbeatAt)}` : 'sem instância'}
                      </p>
                      {instance && instance.observedStatus !== 'online' ? (
                        <p className="text-[11px] text-muted">visto {formatDateTime(instance.lastSeenAt)}</p>
                      ) : null}
                    </td>
                    <td className={tableCellClass}>
                      {instance ? (
                        <div className="text-xs text-ink">
                          <span className="tabular-nums">
                            {Math.round(instance.use)}% · {instance.reportedInflight}/{instance.capacity}
                          </span>
                          <p className="text-[11px] text-muted">
                            {instance.reserved} reservado(s) · contrato v{instance.offersContractVersion || '?'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td className={tableCellClass}>
                      <div className="flex flex-wrap gap-1">
                        {(instance?.capabilities ?? []).length > 0 ? (
                          instance?.capabilities.map((capability) => (
                            <Badge key={capability} variant="neutral">
                              {capability}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </div>
                    </td>
                    <td className={tableCellClass}>
                      <Toggle
                        checked={service.enabled}
                        disabled={toggleEnabled.isPending}
                        label={`Serviço ${service.enabled ? 'habilitado' : 'desabilitado'}`}
                        onChange={(checked) => toggleEnabled.mutate({ id: service.serviceId, enabled: checked })}
                      />
                    </td>
                    <td className={`${tableCellClass} text-right`}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="Editar"
                          aria-label={`Editar ${service.url}`}
                          className="rounded-lg p-2 text-primary hover:bg-info"
                          onClick={() => openEdit(service)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          title="Remover"
                          aria-label={`Remover ${service.url}`}
                          className="rounded-lg p-2 text-danger hover:bg-danger/10"
                          onClick={() => setRemoving(service)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Editar serviço' : 'Novo serviço de extração'}
        description="URL/DNS do worker e a env que guarda a chave (o segredo não é gravado)."
        onClose={closeModal}
      >
        <div className="space-y-4">
          <InputField
            label="URL/DNS do serviço"
            placeholder="api-scrapping.vupia.com.br"
            value={form.url}
            onChange={(event) => setForm({ ...form, url: event.target.value })}
            hint="Somente host:porta (sem https:// e sem caminho)."
          />
          <InputField
            label="Nome (opcional)"
            placeholder="Worker Oracle"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <InputField
            label="Env da chave (opcional)"
            placeholder="EXTRACTOR_KEY_ORACLE"
            value={form.keyEnv}
            onChange={(event) => setForm({ ...form, keyEnv: event.target.value })}
            hint="Nome da variável de ambiente com a chave HMAC deste worker."
          />
          <InputField
            label="Observações (opcional)"
            placeholder="VPS Oracle 4 vCPU / 12 GB"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
          <div className="flex items-center gap-2 text-sm text-ink">
            <Toggle
              checked={form.enabled}
              label="Serviço habilitado"
              onChange={(checked) => setForm({ ...form, enabled: checked })}
            />
            Habilitado (entra na seleção do pool)
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={closeModal}>
              Cancelar
            </Button>
            <Button loading={saving} onClick={save}>
              {editing ? 'Salvar' : 'Cadastrar'}
            </Button>
          </div>
        </div>
      </Modal>

      <AlertDialog
        open={removing !== null}
        variant="danger"
        loading={removeService.isPending}
        title="Remover serviço?"
        description={removing?.url}
        confirmLabel="Remover"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) removeService.mutate(removing.serviceId)
        }}
      >
        <p className="text-sm text-muted">
          O worker sai da seleção do pool. Jobs em execução terminam; os próximos não são enviados para ele.
        </p>
      </AlertDialog>
    </div>
  )
}
