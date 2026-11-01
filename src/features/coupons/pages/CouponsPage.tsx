import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Clock,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  TicketPercent,
  TriangleAlert,
  Trash2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import DropdownMenu, { DropdownMenuItem } from '../../../components/ui/DropdownMenu.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import CouponFormModal from '../components/CouponFormModal.tsx'
import CouponLinksTab from '../components/CouponLinksTab.tsx'
import { couponApi } from '../../../services/couponApi.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { CouponStatus, ICoupon } from '../../../types/coupon.ts'
import {
  formatCouponBenefit,
  formatCouponCondition,
  formatCouponValidity,
} from '../couponFormat.ts'

// ============================================================================
// Cupons — lista com busca/filtros, cadastro e edição em duas etapas. A aba
// "Links de cupons" é apenas visual nesta fase.
// ============================================================================

const COUPON_STATUS_UI: Record<CouponStatus, { label: string; icon: LucideIcon; className: string }> = {
  active: { label: 'Ativo', icon: CheckCircle2, className: 'text-success' },
  paused: { label: 'Pausado', icon: PauseCircle, className: 'text-warning' },
  scheduled: { label: 'Agendado', icon: Clock, className: 'text-muted' },
  expired: { label: 'Expirado', icon: TriangleAlert, className: 'text-muted' },
}

const STATUS_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativo' },
  { value: 'paused', label: 'Pausado' },
  { value: 'scheduled', label: 'Agendado' },
  { value: 'expired', label: 'Expirado' },
]

function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

function automationLabel(count: number): string {
  return count === 1 ? '1 automação' : `${count} automações`
}

function CouponStatusLabel({ status }: { status: CouponStatus }) {
  const ui = COUPON_STATUS_UI[status]
  const Icon = ui.icon
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${ui.className}`}>
      <Icon className="size-4" aria-hidden />
      {ui.label}
    </span>
  )
}

function CouponActions({
  coupon,
  pausing,
  openUp = false,
  onEdit,
  onTogglePause,
  onDelete,
}: {
  coupon: ICoupon
  pausing: boolean
  openUp?: boolean
  onEdit: () => void
  onTogglePause: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu
      align="end"
      className={openUp ? '-translate-y-[calc(100%_+_60px)]' : ''}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Ações do cupom ${coupon.name}`}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </button>
      )}
    >
      <DropdownMenuItem icon={Pencil} onClick={onEdit}>
        Editar
      </DropdownMenuItem>
      {coupon.status !== 'expired' ? (
        <DropdownMenuItem
          icon={coupon.paused ? PlayCircle : PauseCircle}
          disabled={pausing}
          onClick={onTogglePause}
        >
          {coupon.paused ? 'Reativar' : 'Pausar'}
        </DropdownMenuItem>
      ) : null}
      <DropdownMenuItem icon={Trash2} danger onClick={onDelete}>
        Excluir
      </DropdownMenuItem>
    </DropdownMenu>
  )
}

export default function CouponsPage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'coupons' | 'links'>('coupons')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebounced(searchInput)
  const searchTerm = search.trim()
  const [marketplace, setMarketplace] = useState<Marketplace | ''>('')
  const [status, setStatus] = useState<CouponStatus | ''>('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [modal, setModal] = useState<{ coupon: ICoupon | null; step: 1 | 2 } | null>(null)
  const [removing, setRemoving] = useState<ICoupon | null>(null)

  const { data: catalog } = useQuery({
    queryKey: ['platforms', 'catalog'],
    queryFn: marketplaceApi.platformCatalog,
  })

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['coupons', { search: searchTerm, marketplace, status, page, limit }],
    queryFn: () =>
      couponApi.getAll({
        ...(searchTerm ? { search: searchTerm } : {}),
        ...(marketplace ? { marketplace } : {}),
        ...(status ? { status } : {}),
        page,
        limit,
      }),
    enabled: tab === 'coupons',
  })

  const coupons = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, data?.totalPages ?? 1)
  const hasFilters = Boolean(searchTerm || marketplace || status)

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['coupons'] })
  }

  const togglePause = useMutation({
    mutationFn: (coupon: ICoupon) => couponApi.update(coupon.couponId, { paused: !coupon.paused }),
    onSuccess: (_coupon, coupon) => {
      invalidate()
      toast.success(coupon.paused ? 'Cupom reativado.' : 'Cupom pausado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (coupon: ICoupon) => couponApi.remove(coupon.couponId),
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Cupom excluído.')
      if (page > 1 && coupons.length === 1) setPage(page - 1)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function openCreate() {
    setModal({ coupon: null, step: 1 })
  }

  function clearFilters() {
    setSearchInput('')
    setMarketplace('')
    setStatus('')
    setPage(1)
  }

  const platformOptions = [
    { value: '', label: 'Todas as plataformas' },
    ...(catalog ?? []).map((entry) => ({
      value: entry.marketplace,
      label: MARKETPLACE_LABELS[entry.marketplace],
    })),
  ]

  const actions = (coupon: ICoupon, openUp = false) => (
    <CouponActions
      coupon={coupon}
      pausing={togglePause.isPending && togglePause.variables?.couponId === coupon.couponId}
      openUp={openUp}
      onEdit={() => setModal({ coupon, step: 1 })}
      onTogglePause={() => togglePause.mutate(coupon)}
      onDelete={() => setRemoving(coupon)}
    />
  )

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-ink">Cupons</h1>
        <p className="mt-1 text-sm text-muted">
          Cadastre cupons para incluir nas ofertas ou divulgar nos seus grupos.
        </p>
      </div>

      <Tabs
        tabs={[
          { id: 'coupons', label: 'Cupons cadastrados' },
          { id: 'links', label: 'Links de cupons' },
        ]}
        active={tab}
        onChange={(id) => setTab(id === 'links' ? 'links' : 'coupons')}
      />

      {tab === 'links' ? (
        <CouponLinksTab />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full sm:min-w-0 sm:flex-1">
              <InputField
                aria-label="Buscar cupons"
                placeholder="Buscar cupons por nome, código ou link..."
                icon={<Search className="size-4" aria-hidden />}
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value)
                  setPage(1)
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Select
                aria-label="Filtrar por plataforma"
                className="w-full sm:w-52"
                value={marketplace}
                onChange={(value) => {
                  setMarketplace(value as Marketplace | '')
                  setPage(1)
                }}
                options={platformOptions}
              />
              <Select
                aria-label="Filtrar por status"
                className="w-full sm:w-44"
                value={status}
                onChange={(value) => {
                  setStatus(value as CouponStatus | '')
                  setPage(1)
                }}
                options={STATUS_OPTIONS}
              />
            </div>
            <Button className="h-11 w-full sm:w-auto" onClick={openCreate}>
              <Plus className="size-4" aria-hidden />
              Novo cupom
            </Button>
          </div>

          <Card className="p-4">
            {isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3, 4].map((index) => (
                  <Skeleton key={index} className="h-12" />
                ))}
              </div>
            ) : isError ? (
              <EmptyState
                icon={TriangleAlert}
                title="Não foi possível carregar os cupons"
                description="Tente novamente em instantes."
                action={<Button variant="outline" className="h-11 sm:h-10" onClick={() => void refetch()}>Tentar novamente</Button>}
              />
            ) : coupons.length === 0 ? (
              hasFilters ? (
                <EmptyState
                  icon={Search}
                  title="Nenhum cupom encontrado"
                  description="Tente outro termo ou limpe os filtros."
                  action={<Button variant="outline" className="h-11 sm:h-10" onClick={clearFilters}>Limpar filtros</Button>}
                />
              ) : (
                <EmptyState
                  icon={TicketPercent}
                  title="Nenhum cupom cadastrado"
                  description="Cadastre o primeiro cupom para incluir nas suas ofertas."
                  action={<Button className="h-11" onClick={openCreate}>Novo cupom</Button>}
                />
              )
            ) : (
              <>
                <div className="hidden md:block">
                  <Table>
                    <thead className={tableHeadClass}>
                      <tr>
                        <th className="py-2 pr-4 text-left">Cupom</th>
                        <th className="py-2 pr-4 text-left">Plataforma</th>
                        <th className="py-2 pr-4 text-left">Benefício</th>
                        <th className="py-2 pr-4 text-left">Validade</th>
                        <th className="py-2 pr-4 text-left">Status</th>
                        <th className="py-2 pr-4 text-left">Automações</th>
                        <th className="py-2 pr-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coupons.map((coupon, index) => {
                        const condition = formatCouponCondition(coupon)
                        return (
                          <tr key={coupon.couponId} className={tableRowClass}>
                            <td className={`${tableCellClass} max-w-56`}>
                              <p className="truncate font-semibold text-ink">{coupon.name}</p>
                              <p className="mt-0.5 text-xs text-muted">{coupon.code ?? 'Por link'}</p>
                            </td>
                            <td className={tableCellClass}>
                              <div className="flex items-center gap-2 whitespace-nowrap">
                                <MarketplaceLogo marketplace={coupon.marketplace} className="size-5" />
                                <span className="text-ink">{MARKETPLACE_LABELS[coupon.marketplace]}</span>
                              </div>
                            </td>
                            <td className={tableCellClass}>
                              <p className="whitespace-nowrap text-ink">{formatCouponBenefit(coupon)}</p>
                              {condition ? <p className="mt-0.5 text-xs text-muted">{condition}</p> : null}
                            </td>
                            <td className={`${tableCellClass} whitespace-nowrap text-xs text-muted`}>
                              {formatCouponValidity(coupon)}
                            </td>
                            <td className={tableCellClass}>
                              <CouponStatusLabel status={coupon.status} />
                            </td>
                            <td className={tableCellClass}>
                              <button
                                type="button"
                                className="whitespace-nowrap text-xs font-semibold text-primary hover:underline"
                                onClick={() => setModal({ coupon, step: 2 })}
                              >
                                {coupon.autoOfferIds.length > 0
                                  ? automationLabel(coupon.autoOfferIds.length)
                                  : 'Associar'}
                              </button>
                            </td>
                            <td className={`${tableCellClass} text-right`}>
                              {actions(coupon, index >= coupons.length - 2)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </Table>
                </div>

                <div className="space-y-3 md:hidden">
                  {coupons.map((coupon) => {
                    const condition = formatCouponCondition(coupon)
                    return (
                      <article key={coupon.couponId} className="rounded-xl border border-line p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{coupon.name}</p>
                            <p className="mt-0.5 text-xs text-muted">{coupon.code ?? 'Por link'}</p>
                          </div>
                          <CouponStatusLabel status={coupon.status} />
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                          <MarketplaceLogo marketplace={coupon.marketplace} className="size-4" />
                          {MARKETPLACE_LABELS[coupon.marketplace]}
                        </div>
                        <p className="mt-2 text-sm text-ink">{formatCouponBenefit(coupon)}</p>
                        {condition ? <p className="text-xs text-muted">{condition}</p> : null}
                        <p className="mt-1 text-xs text-muted">{formatCouponValidity(coupon)}</p>
                        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                          <button
                            type="button"
                            className="text-xs font-semibold text-primary hover:underline"
                            onClick={() => setModal({ coupon, step: 2 })}
                          >
                            {coupon.autoOfferIds.length > 0
                              ? automationLabel(coupon.autoOfferIds.length)
                              : 'Associar'}
                          </button>
                          {actions(coupon)}
                        </div>
                      </article>
                    )
                  })}
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center justify-between gap-3 sm:contents">
                    <p className="text-xs text-muted">{total === 1 ? '1 cupom' : `${total} cupons`}</p>
                    <Select
                      aria-label="Itens por página"
                      className="w-20 sm:ml-auto"
                      value={String(limit)}
                      onChange={(value) => {
                        setLimit(Number(value))
                        setPage(1)
                      }}
                      options={[
                        { value: '10', label: '10' },
                        { value: '20', label: '20' },
                        { value: '50', label: '50' },
                      ]}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <Button variant="outline" className="h-11" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      Anterior
                    </Button>
                    <span className="text-xs text-muted">{page} de {totalPages}</span>
                    <Button
                      variant="outline"
                      className="h-11"
                      disabled={page >= totalPages}
                      onClick={() => setPage(page + 1)}
                    >
                      Próxima
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </>
      )}

      {modal ? (
        <CouponFormModal
          coupon={modal.coupon}
          initialStep={modal.step}
          defaultMarketplace={catalog?.[0]?.marketplace}
          onClose={() => setModal(null)}
        />
      ) : null}

      <AlertDialog
        open={removing !== null}
        title="Excluir cupom?"
        description={removing ? `"${removing.name}" será removido definitivamente.` : undefined}
        confirmLabel="Excluir"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </div>
  )
}
