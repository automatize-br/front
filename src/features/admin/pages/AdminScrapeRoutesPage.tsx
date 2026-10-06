import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Link2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'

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
import { MARKETPLACE_LABELS, MARKETPLACES } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { IAdminScrapeRoute, ScrapeRouteStatus } from '../../../types/admin.ts'

// ============================================================================
// Rotas de coleta (WebScrapping dinâmico) — ADMIN. Cadastro por plataforma de
// uma LISTA de URLs usadas na coleta, com FEEDBACK de saúde (funcionando?
// quantas ofertas?) para controlarmos a performance das plataformas.
// ============================================================================

const STATUS_LABELS: Record<ScrapeRouteStatus, string> = {
  UNCHECKED: 'Não verificada',
  OK: 'Funcionando',
  EMPTY: 'Sem ofertas',
  BLOCKED: 'Bloqueada',
  ERROR: 'Erro',
}

const STATUS_BADGE: Record<ScrapeRouteStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  OK: 'success',
  EMPTY: 'warning',
  BLOCKED: 'danger',
  ERROR: 'danger',
  UNCHECKED: 'neutral',
}

interface RouteForm {
  marketplace: Marketplace
  url: string
  label: string
  active: boolean
}

function formatDateTime(iso: string | null): string {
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

export default function AdminScrapeRoutesPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Marketplace | ''>('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<IAdminScrapeRoute | null>(null)
  const [removing, setRemoving] = useState<IAdminScrapeRoute | null>(null)
  const [form, setForm] = useState<RouteForm>({ marketplace: 'mercadolivre', url: '', label: '', active: true })

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'scrape-routes', filter],
    queryFn: () => adminApi.listScrapeRoutes(filter || undefined),
  })

  const routes = useMemo(() => data ?? [], [data])
  const marketplacesInList = useMemo(
    () => [...new Set(routes.map((route) => route.marketplace))],
    [routes],
  )

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'scrape-routes'] })
  }
  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const createRoute = useMutation({
    mutationFn: (input: RouteForm) =>
      adminApi.createScrapeRoute({
        marketplace: input.marketplace,
        url: input.url.trim(),
        label: input.label.trim(),
        active: input.active,
      }),
    onSuccess: () => {
      invalidate()
      closeModal()
      toast.success('Rota cadastrada.')
    },
    onError,
  })

  const updateRoute = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { url?: string; label?: string; active?: boolean } }) =>
      adminApi.updateScrapeRoute(id, patch),
    onSuccess: () => {
      invalidate()
      closeModal()
      toast.success('Rota atualizada.')
    },
    onError,
  })

  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => adminApi.updateScrapeRoute(id, { active }),
    onSuccess: () => invalidate(),
    onError,
  })

  const removeRoute = useMutation({
    mutationFn: (id: string) => adminApi.removeScrapeRoute(id),
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Rota removida.')
    },
    onError,
  })

  const checkRoute = useMutation({
    mutationFn: (id: string) => adminApi.checkScrapeRoute(id),
    onSuccess: () => {
      invalidate()
      toast.success('Rota verificada.')
    },
    onError,
  })

  const checkAll = useMutation({
    mutationFn: async (marketplaces: Marketplace[]) => {
      const results: IAdminScrapeRoute[] = []
      for (const marketplace of marketplaces) {
        results.push(...(await adminApi.checkScrapeRoutes(marketplace)))
      }
      return results
    },
    onSuccess: (results) => {
      // A verificação segue em SEGUNDO PLANO (202) — reconsulta em instantes.
      invalidate()
      for (const delay of [4000, 12000]) {
        window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['admin', 'scrape-routes'] }), delay)
      }
      toast.success(`Verificação iniciada (${results.length} rota(s)) — o resultado aparece em instantes.`)
    },
    onError,
  })

  function openCreate() {
    setEditing(null)
    setForm({ marketplace: filter || 'mercadolivre', url: '', label: '', active: true })
    setModalOpen(true)
  }

  function openEdit(route: IAdminScrapeRoute) {
    setEditing(route)
    setForm({ marketplace: route.marketplace, url: route.url, label: route.label, active: route.active })
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditing(null)
  }

  function save() {
    if (!form.url.trim()) {
      toast.error('Informe a URL da rota.')
      return
    }
    if (editing) {
      updateRoute.mutate({
        id: editing.scrapeRouteId,
        patch: { url: form.url.trim(), label: form.label.trim(), active: form.active },
      })
    } else {
      createRoute.mutate(form)
    }
  }

  const saving = createRoute.isPending || updateRoute.isPending

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-bold text-ink">Rotas de coleta</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-muted">
            Cadastre as URLs usadas na coleta de cada plataforma. A coleta busca em TODAS as rotas ativas e agrega o
            resultado. Cada rota tem o feedback de saúde (funcionando, nº de ofertas).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            loading={checkAll.isPending}
            disabled={routes.length === 0}
            onClick={() => checkAll.mutate(marketplacesInList)}
          >
            <RefreshCw className="mr-1.5 size-4" aria-hidden />
            Verificar todas
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 size-4" aria-hidden />
            Nova rota
          </Button>
        </div>
      </Card>

      <Card className="p-4">
        <div className="mb-4 flex items-center gap-3">
          <label htmlFor="scrape-filter" className="text-xs font-medium text-muted">
            Plataforma
          </label>
          <select
            id="scrape-filter"
            className="h-10 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
            value={filter}
            onChange={(event) => setFilter(event.target.value as Marketplace | '')}
          >
            <option value="">Todas</option>
            {MARKETPLACES.map((marketplace) => (
              <option key={marketplace} value={marketplace}>
                {MARKETPLACE_LABELS[marketplace]}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon={Link2}
            title="Não foi possível carregar as rotas"
            description="Tente novamente em instantes."
          />
        ) : routes.length === 0 ? (
          <EmptyState
            icon={Link2}
            title="Nenhuma rota cadastrada"
            description="Cadastre a primeira URL de coleta para uma plataforma."
            action={<Button onClick={openCreate}>Nova rota</Button>}
          />
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="py-2 pr-4 text-left">Plataforma</th>
                <th className="py-2 pr-4 text-left">URL</th>
                <th className="py-2 pr-4 text-left">Status</th>
                <th className="py-2 pr-4 text-left">Ofertas</th>
                <th className="py-2 pr-4 text-left">Última verificação</th>
                <th className="py-2 pr-4 text-left">Ativa</th>
                <th className="py-2 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {routes.map((route) => (
                <tr key={route.scrapeRouteId} className={tableRowClass}>
                  <td className={`${tableCellClass} font-medium text-ink`}>
                    {MARKETPLACE_LABELS[route.marketplace]}
                  </td>
                  <td className={tableCellClass}>
                    <div className="flex flex-col">
                      <a
                        href={route.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-[22rem] truncate text-primary hover:underline"
                        title={route.url}
                      >
                        {route.url}
                      </a>
                      {route.label ? <span className="text-[11px] text-muted">{route.label}</span> : null}
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    <Badge variant={STATUS_BADGE[route.status]}>{STATUS_LABELS[route.status]}</Badge>
                    {route.lastError ? <p className="mt-1 max-w-[16rem] text-[11px] text-muted">{route.lastError}</p> : null}
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-sm tabular-nums text-ink">
                      {route.offerCount === null ? '—' : route.offerCount}
                    </span>
                  </td>
                  <td className={tableCellClass}>
                    <span className="text-xs text-muted">{formatDateTime(route.lastCheckedAt)}</span>
                  </td>
                  <td className={tableCellClass}>
                    <Toggle
                      checked={route.active}
                      disabled={toggleActive.isPending}
                      label={`Rota ${route.active ? 'ativa' : 'inativa'}`}
                      onChange={(checked) => toggleActive.mutate({ id: route.scrapeRouteId, active: checked })}
                    />
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="outline"
                        loading={checkRoute.isPending && checkRoute.variables === route.scrapeRouteId}
                        onClick={() => checkRoute.mutate(route.scrapeRouteId)}
                      >
                        <RefreshCw className="mr-1.5 size-4" aria-hidden />
                        Verificar
                      </Button>
                      <button
                        type="button"
                        title="Editar"
                        aria-label={`Editar rota de ${route.marketplace}`}
                        className="rounded-lg p-2 text-primary hover:bg-info"
                        onClick={() => openEdit(route)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        title="Remover"
                        aria-label={`Remover rota de ${route.marketplace}`}
                        className="rounded-lg p-2 text-danger hover:bg-danger/10"
                        onClick={() => setRemoving(route)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Editar rota' : 'Nova rota de coleta'}
        description={editing ? MARKETPLACE_LABELS[editing.marketplace] : 'Cadastre uma URL usada na coleta'}
        onClose={closeModal}
      >
        <div className="space-y-4">
          {editing ? (
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">Plataforma</span>
              <p className="text-sm text-muted">{MARKETPLACE_LABELS[editing.marketplace]}</p>
            </div>
          ) : (
            <div>
              <label htmlFor="scrape-marketplace" className="mb-1.5 block text-sm font-medium text-ink">
                Plataforma
              </label>
              <select
                id="scrape-marketplace"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.marketplace}
                onChange={(event) => setForm({ ...form, marketplace: event.target.value as Marketplace })}
              >
                {MARKETPLACES.map((marketplace) => (
                  <option key={marketplace} value={marketplace}>
                    {MARKETPLACE_LABELS[marketplace]}
                  </option>
                ))}
              </select>
            </div>
          )}

          <InputField
            label="URL de coleta"
            placeholder="https://www.mercadolivre.com.br/ofertas"
            value={form.url}
            onChange={(event) => setForm({ ...form, url: event.target.value })}
            hint="Precisa ser do domínio da própria plataforma."
          />
          <InputField
            label="Rótulo (opcional)"
            placeholder="Ofertas do dia"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
          />
          <div className="flex items-center gap-2 text-sm text-ink">
            <Toggle checked={form.active} label="Rota ativa" onChange={(checked) => setForm({ ...form, active: checked })} />
            Ativa (entra na coleta)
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
        loading={removeRoute.isPending}
        title="Remover rota?"
        description={removing ? removing.url : undefined}
        confirmLabel="Remover"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) removeRoute.mutate(removing.scrapeRouteId)
        }}
      >
        <p className="text-sm text-muted">A URL sai da coleta da plataforma.</p>
      </AlertDialog>
    </div>
  )
}
