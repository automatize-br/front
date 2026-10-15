import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Ban, ChevronLeft, ChevronRight, CreditCard, Eye, Pencil, Plus, RotateCcw, Search, UserCog, UserX } from 'lucide-react'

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
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { PLAN_LABELS } from '../../../types/plan.ts'
import type { IAdminBulkResult, IAdminUserCreate } from '../../../types/admin.ts'
import type { IUser, UserLevel, UserStatus } from '../../../types/user.ts'

const LEVEL_OPTIONS = Object.keys(PLAN_LABELS) as UserLevel[]

const LEVEL_BADGE: Record<UserLevel, 'success' | 'info' | 'warning' | 'neutral' | 'danger'> = {
  none: 'neutral',
  basic: 'info',
  lite: 'info',
  pro: 'success',
  admin: 'danger',
  gift: 'warning',
  assinatura: 'success'
}

type ConfirmKind = 'deactivate' | 'resetFree' | 'cancelSub'

type CreateForm = {
  name: string
  lastName: string
  email: string
  password: string
  level: UserLevel
  status: UserStatus
  giftDays: string
}

// Status de pagamento aceitos pelo backend (PaymentStatus da API). Os "legacy"
// (Incomplete/Pending/Successful) vêm do gateway PerfectPay.
const PAYMENT_OPTIONS: { value: string; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'trialing', label: 'Em teste' },
  { value: 'past_due', label: 'Em atraso' },
  { value: 'canceled', label: 'Cancelado' },
  { value: 'unpaid', label: 'Não pago' },
  { value: 'paused', label: 'Pausado' },
  { value: 'Successful', label: 'Sucesso (PerfectPay)' },
  { value: 'Pending', label: 'Pendente (PerfectPay)' },
  { value: 'Incomplete', label: 'Incompleto (PerfectPay)' },
  { value: 'incomplete', label: 'Incompleto' },
  { value: 'incomplete_expired', label: 'Incompleto expirado' },
]
const PAYMENT_LABELS: Record<string, string> = Object.fromEntries(
  PAYMENT_OPTIONS.map((option) => [option.value, option.label]),
)

export default function AdminUsersPage() {
  const me = useAuthenticationStore((state) => state.user)
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)
  const level = searchParams.get('level') ?? ''
  const status = searchParams.get('status') ?? ''
  const search = searchParams.get('search') ?? ''

  const [searchInput, setSearchInput] = useState(search)
  const [levelTarget, setLevelTarget] = useState<IUser | null>(null)
  const [levelValue, setLevelValue] = useState<UserLevel>('none')
  const [giftDays, setGiftDays] = useState('30')
  const [paymentTarget, setPaymentTarget] = useState<IUser | null>(null)
  const [paymentValue, setPaymentValue] = useState('active')
  const [detailTarget, setDetailTarget] = useState<IUser | null>(null)
  const [editTarget, setEditTarget] = useState<IUser | null>(null)
  const [editForm, setEditForm] = useState({ name: '', lastName: '', email: '', password: '' })
  const [confirm, setConfirm] = useState<{ kind: ConfirmKind; user: IUser } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)
  const [bulkReason, setBulkReason] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>({
    name: '',
    lastName: '',
    email: '',
    password: '',
    level: 'none',
    status: 'A',
    giftDays: '30',
  })

  // Debounce da busca → URL (fonte única da query). Sem setState no efeito.
  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === search) return
    const timer = setTimeout(() => {
      clearSelection()
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (trimmed) next.set('search', trimmed)
        else next.delete('search')
        next.set('page', '1')
        return next
      }, { replace: true })
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput, search, setSearchParams])

  const params = {
    page,
    limit: 20,
    ...(level ? { level } : {}),
    ...(status ? { status: status as UserStatus } : {}),
    ...(search ? { search } : {}),
  }

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ['admin', 'users', { page, level, status, search }],
    queryFn: () => adminApi.listUsers(params),
    placeholderData: keepPreviousData,
  })

  const { data: subscription } = useQuery({
    queryKey: ['admin', 'subscription', detailTarget?.email ?? ''],
    queryFn: () => adminApi.getSubscription(detailTarget?.email ?? ''),
    enabled: Boolean(detailTarget),
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
  }
  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  const setLevel = useMutation({
    mutationFn: ({ email, value, days }: { email: string; value: UserLevel; days?: number }) =>
      adminApi.updateLevel(email, value, days),
    onSuccess: () => {
      invalidate()
      setLevelTarget(null)
      toast.success('Nível atualizado.')
    },
    onError,
  })

  const setPayment = useMutation({
    mutationFn: ({ email, value }: { email: string; value: string }) => adminApi.updatePaymentStatus(email, value),
    onSuccess: () => {
      invalidate()
      setPaymentTarget(null)
      toast.success('Pagamento atualizado.')
    },
    onError,
  })

  const createUser = useMutation({
    mutationFn: (input: IAdminUserCreate) => adminApi.createUser(input),
    onSuccess: () => {
      invalidate()
      setCreateOpen(false)
      toast.success('Usuário criado.')
    },
    onError,
  })

  const saveProfile = useMutation({
    mutationFn: ({ email, input }: { email: string; input: { name: string; lastName: string; email: string; password?: string } }) =>
      adminApi.updateUser(email, input),
    onSuccess: () => {
      invalidate()
      setEditTarget(null)
      toast.success('Dados do usuário atualizados.')
    },
    onError,
  })

  const deactivate = useMutation({
    mutationFn: (email: string) => adminApi.deactivate(email),
    onSuccess: () => {
      invalidate()
      setConfirm(null)
      toast.success('Usuário desativado e sessões revogadas.')
    },
    onError,
  })

  const activate = useMutation({
    mutationFn: (email: string) => adminApi.activate(email),
    onSuccess: () => {
      invalidate()
      toast.success('Usuário reativado.')
    },
    onError,
  })

  const resetFree = useMutation({
    mutationFn: (email: string) => adminApi.resetToFreePlan(email),
    onSuccess: () => {
      invalidate()
      setConfirm(null)
      toast.success('Usuário resetado para sem plano.')
    },
    onError,
  })

  const cancelSub = useMutation({
    mutationFn: (email: string) => adminApi.cancelSubscription(email),
    onSuccess: () => {
      invalidate()
      setConfirm(null)
      toast.success('Assinatura cancelada.')
    },
    onError,
  })

  // --- Ações em lote ---------------------------------------------------------
  function toggleSelect(email: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(email)) next.delete(email)
      else next.add(email)
      return next
    })
  }
  function clearSelection() {
    setSelected(new Set())
  }
  function bulkSummary(result: IAdminBulkResult) {
    const { ok, failed } = result.summary
    if (ok === 0) toast.error(`Falha em todos (${failed}).`)
    else if (failed > 0) toast.warning(`${ok} atualizado(s) · ${failed} falha(s).`)
    else toast.success(`${ok} atualizado(s).`)
  }

  const bulkActivate = useMutation({
    mutationFn: (emails: string[]) => adminApi.bulkStatusChange('activate', emails),
    onSuccess: (result) => {
      invalidate()
      clearSelection()
      bulkSummary(result)
    },
    onError,
  })

  const bulkDeactivate = useMutation({
    mutationFn: ({ emails, reason }: { emails: string[]; reason?: string }) =>
      adminApi.bulkStatusChange('deactivate', emails, reason),
    onSuccess: (result) => {
      invalidate()
      clearSelection()
      setBulkConfirmOpen(false)
      setBulkReason('')
      bulkSummary(result)
    },
    onError,
  })

  function openLevel(user: IUser) {
    setLevelTarget(user)
    setLevelValue(user.level)
    setGiftDays('30')
  }

  function openPayment(user: IUser) {
    setPaymentTarget(user)
    setPaymentValue(user.paymentStatus ?? 'active')
  }

  function openEdit(user: IUser) {
    setEditTarget(user)
    setEditForm({ name: user.name, lastName: user.lastName, email: user.email, password: '' })
  }

  function openCreate() {
    setCreateForm({ name: '', lastName: '', email: '', password: '', level: 'none', status: 'A', giftDays: '30' })
    setCreateOpen(true)
  }

  function changeParam(key: string, value: string) {
    clearSelection()
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      next.set('page', '1')
      return next
    }, { replace: true })
  }

  function goToPage(next: number) {
    clearSelection()
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev)
      params.set('page', String(next))
      return params
    })
  }

  const items = data?.items ?? []
  const totalPages = data?.totalPages ?? 0
  const confirmLoading = deactivate.isPending || resetFree.isPending || cancelSub.isPending

  const selectableEmails = items.map((user) => user.email)
  const allSelected = selectableEmails.length > 0 && selectableEmails.every((email) => selected.has(email))
  function toggleSelectAll() {
    setSelected(allSelected ? new Set() : new Set(selectableEmails))
  }

  const confirmTitle =
    confirm?.kind === 'deactivate'
      ? 'Desativar usuário?'
      : confirm?.kind === 'resetFree'
        ? 'Resetar para sem plano?'
        : 'Cancelar assinatura?'

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <InputField
            type="search"
            label="Buscar"
            placeholder="Nome ou e-mail"
            icon={<Search className="size-4" aria-hidden />}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <div>
            <label htmlFor="admin-level" className="mb-1.5 block text-sm font-medium text-ink">Nível</label>
            <select
              id="admin-level"
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
              value={level}
              onChange={(event) => changeParam('level', event.target.value)}
            >
              <option value="">Todos</option>
              {LEVEL_OPTIONS.map((option) => (
                <option key={option} value={option}>{PLAN_LABELS[option]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="admin-status" className="mb-1.5 block text-sm font-medium text-ink">Status</label>
            <select
              id="admin-status"
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
              value={status}
              onChange={(event) => changeParam('status', event.target.value)}
            >
              <option value="">Todos</option>
              <option value="A">Ativo</option>
              <option value="D">Desativado</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 size-4" aria-hidden /> Novo usuário
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon={UserX}
            title="Não foi possível carregar os usuários"
            description="Tente novamente em instantes."
          />
        ) : items.length === 0 ? (
          <EmptyState icon={UserX} title="Nenhum usuário encontrado" description="Ajuste a busca ou os filtros." />
        ) : (
          <>
            {selected.size > 0 ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
                <span role="status" aria-live="polite" className="text-sm text-ink">
                  {selected.size} selecionado(s)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="md"
                    variant="outline"
                    loading={bulkActivate.isPending}
                    disabled={bulkDeactivate.isPending}
                    onClick={() => bulkActivate.mutate([...selected])}
                  >
                    Ativar
                  </Button>
                  <Button
                    size="md"
                    variant="outline"
                    className="border-danger text-danger hover:bg-danger/5"
                    loading={bulkDeactivate.isPending}
                    disabled={bulkActivate.isPending}
                    onClick={() => setBulkConfirmOpen(true)}
                  >
                    Desativar
                  </Button>
                  <Button size="md" variant="ghost" onClick={clearSelection}>
                    Limpar
                  </Button>
                </div>
              </div>
            ) : null}
            <Table>
              <thead className={tableHeadClass}>
                <tr>
                  <th className="py-2 pr-4 text-left">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos"
                      checked={allSelected}
                      disabled={selectableEmails.length === 0}
                      ref={(element) => {
                        if (element) {
                          element.indeterminate =
                            !allSelected && selectableEmails.some((email) => selected.has(email))
                        }
                      }}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="py-2 pr-4 text-left">Usuário</th>
                  <th className="py-2 pr-4 text-left">Nível</th>
                  <th className="py-2 pr-4 text-left">Status</th>
                  <th className="py-2 pr-4 text-left">Pagamento</th>
                  <th className="py-2 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((user) => {
                  const isSelf = me?.userId === user.userId
                  return (
                    <tr key={user.userId} className={tableRowClass}>
                      <td className={tableCellClass}>
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${user.email}`}
                          checked={selected.has(user.email)}
                          onChange={() => toggleSelect(user.email)}
                        />
                      </td>
                      <td className={tableCellClass}>
                        <div className="flex flex-col">
                          <span className="font-medium text-ink">{user.name} {user.lastName}</span>
                          <span className="text-xs text-muted">{user.email}</span>
                        </div>
                      </td>
                      <td className={tableCellClass}>
                        <Badge variant={LEVEL_BADGE[user.level]}>{PLAN_LABELS[user.level]}</Badge>
                      </td>
                      <td className={tableCellClass}>
                        <Badge variant={user.status === 'A' ? 'success' : 'danger'}>
                          {user.status === 'A' ? 'Ativo' : 'Desativado'}
                        </Badge>
                      </td>
                      <td className={tableCellClass}>
                        <span className="text-xs text-muted">
                          {user.paymentStatus ? (PAYMENT_LABELS[user.paymentStatus] ?? user.paymentStatus) : '—'}
                        </span>
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          {isSelf ? (
                            <span className="mr-1 text-[10px] font-semibold uppercase text-muted">você</span>
                          ) : null}
                          <button
                            type="button"
                            title="Detalhes"
                            aria-label={`Detalhes de ${user.email}`}
                            className="rounded-lg p-2 text-muted hover:bg-hover"
                            onClick={() => setDetailTarget(user)}
                          >
                            <Eye className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            title="Editar dados"
                            aria-label={`Editar dados de ${user.email}`}
                            className="rounded-lg p-2 text-primary hover:bg-info"
                            onClick={() => openEdit(user)}
                          >
                            <Pencil className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            title="Alterar nível"
                            aria-label={`Alterar nível de ${user.email}`}
                            className="rounded-lg p-2 text-primary hover:bg-info"
                            onClick={() => openLevel(user)}
                          >
                            <UserCog className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            title="Alterar pagamento"
                            aria-label={`Alterar pagamento de ${user.email}`}
                            className="rounded-lg p-2 text-primary hover:bg-info"
                            onClick={() => openPayment(user)}
                          >
                            <CreditCard className="size-4" aria-hidden />
                          </button>
                          <Toggle
                            checked={user.status === 'A'}
                            disabled={
                              (activate.isPending && activate.variables === user.email) ||
                              (deactivate.isPending && deactivate.variables === user.email)
                            }
                            label={user.status === 'A' ? `Desativar ${user.email}` : `Reativar ${user.email}`}
                            title={
                              user.status === 'A'
                                ? 'Ativo — clique para desativar'
                                : 'Desativado — clique para reativar'
                            }
                            onChange={(next) => {
                              if (next) activate.mutate(user.email)
                              else setConfirm({ kind: 'deactivate', user })
                            }}
                          />
                          <button
                            type="button"
                            title="Resetar para sem plano"
                            aria-label={`Resetar ${user.email}`}
                            className="rounded-lg p-2 text-warning hover:bg-warning/10"
                            onClick={() => setConfirm({ kind: 'resetFree', user })}
                          >
                            <RotateCcw className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            title="Cancelar assinatura"
                            aria-label={`Cancelar assinatura de ${user.email}`}
                            className="rounded-lg p-2 text-muted hover:bg-hover"
                            onClick={() => setConfirm({ kind: 'cancelSub', user })}
                          >
                            <Ban className="size-4" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted" aria-live="polite">
                {data?.total ?? 0} usuário(s){isFetching ? ' · atualizando…' : ''}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="md" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                  <ChevronLeft className="size-4" aria-hidden /> Anterior
                </Button>
                <span className="text-sm text-muted">Página {page} de {Math.max(totalPages, 1)}</span>
                <Button variant="outline" size="md" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>
                  Próxima <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Modal
        open={levelTarget !== null}
        title="Alterar nível"
        description={levelTarget ? `${levelTarget.name} ${levelTarget.lastName} · ${levelTarget.email}` : undefined}
        onClose={() => setLevelTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="level-select" className="mb-1.5 block text-sm font-medium text-ink">Nível</label>
            <select
              id="level-select"
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
              value={levelValue}
              onChange={(event) => setLevelValue(event.target.value as UserLevel)}
            >
              {LEVEL_OPTIONS.map((option) => (
                <option key={option} value={option}>{PLAN_LABELS[option]}</option>
              ))}
            </select>
          </div>

          {levelValue === 'gift' && (
            <InputField
              label="Dias de acesso (gift)"
              type="number"
              min={1}
              max={365}
              value={giftDays}
              onChange={(event) => setGiftDays(event.target.value)}
              hint="Entre 1 e 365 dias."
            />
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setLevelTarget(null)}>Cancelar</Button>
            <Button
              loading={setLevel.isPending}
              onClick={() => {
                if (!levelTarget) return
                const days = levelValue === 'gift' ? Number(giftDays) : undefined
                setLevel.mutate({ email: levelTarget.email, value: levelValue, ...(days !== undefined ? { days } : {}) })
              }}
            >
              Salvar
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={paymentTarget !== null}
        title="Alterar pagamento"
        description={paymentTarget ? `${paymentTarget.name} ${paymentTarget.lastName} · ${paymentTarget.email}` : undefined}
        onClose={() => setPaymentTarget(null)}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="payment-select" className="mb-1.5 block text-sm font-medium text-ink">
              Status de pagamento
            </label>
            <select
              id="payment-select"
              className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
              value={paymentValue}
              onChange={(event) => setPaymentValue(event.target.value)}
            >
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-muted">
              Um status não-pago rebaixa o nível para "sem plano" (mesma regra do gateway).
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPaymentTarget(null)}>Cancelar</Button>
            <Button
              loading={setPayment.isPending}
              onClick={() => {
                if (!paymentTarget) return
                setPayment.mutate({ email: paymentTarget.email, value: paymentValue })
              }}
            >
              Salvar
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={createOpen}
        title="Novo usuário"
        description="A conta é criada ativa, com o e-mail já verificado e a senha definida por você."
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <InputField
              label="Nome"
              value={createForm.name}
              onChange={(event) => setCreateForm((form) => ({ ...form, name: event.target.value }))}
            />
            <InputField
              label="Sobrenome"
              value={createForm.lastName}
              onChange={(event) => setCreateForm((form) => ({ ...form, lastName: event.target.value }))}
            />
          </div>
          <InputField
            label="E-mail"
            type="email"
            autoComplete="off"
            value={createForm.email}
            onChange={(event) => setCreateForm((form) => ({ ...form, email: event.target.value }))}
          />
          <InputField
            label="Senha"
            showPasswordToggle
            autoComplete="new-password"
            value={createForm.password}
            onChange={(event) => setCreateForm((form) => ({ ...form, password: event.target.value }))}
            hint="Mínimo de 6 caracteres. Informe esta senha ao usuário."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="create-level" className="mb-1.5 block text-sm font-medium text-ink">
                Nível / plano
              </label>
              <select
                id="create-level"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={createForm.level}
                onChange={(event) => setCreateForm((form) => ({ ...form, level: event.target.value as UserLevel }))}
              >
                {LEVEL_OPTIONS.map((option) => (
                  <option key={option} value={option}>{PLAN_LABELS[option]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="create-status" className="mb-1.5 block text-sm font-medium text-ink">
                Status
              </label>
              <select
                id="create-status"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={createForm.status}
                onChange={(event) => setCreateForm((form) => ({ ...form, status: event.target.value as UserStatus }))}
              >
                <option value="A">Ativo</option>
                <option value="D">Desativado</option>
              </select>
            </div>
          </div>
          {createForm.level === 'gift' && (
            <InputField
              label="Dias de acesso (gift)"
              type="number"
              min={1}
              max={365}
              value={createForm.giftDays}
              onChange={(event) => setCreateForm((form) => ({ ...form, giftDays: event.target.value }))}
              hint="Entre 1 e 365 dias. Sem realimentação, o acesso é cortado ao fim do prazo."
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button
              loading={createUser.isPending}
              onClick={() => {
                const { giftDays, ...rest } = createForm
                createUser.mutate({
                  ...rest,
                  ...(rest.level === 'gift' ? { giftDays: Number(giftDays) || 0 } : {}),
                })
              }}
            >
              Criar usuário
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={editTarget !== null}
        title="Editar dados do usuário"
        description={editTarget ? editTarget.email : undefined}
        onClose={() => setEditTarget(null)}
      >
        {editTarget && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!editForm.name.trim() || !editForm.lastName.trim() || !editForm.email.trim()) {
                toast.error('Nome, sobrenome e e-mail são obrigatórios.')
                return
              }
              saveProfile.mutate({
                email: editTarget.email,
                input: {
                  name: editForm.name.trim(),
                  lastName: editForm.lastName.trim(),
                  email: editForm.email.trim(),
                  ...(editForm.password ? { password: editForm.password } : {}),
                },
              })
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <InputField
                label="Nome"
                value={editForm.name}
                onChange={(event) => setEditForm((form) => ({ ...form, name: event.target.value }))}
              />
              <InputField
                label="Sobrenome"
                value={editForm.lastName}
                onChange={(event) => setEditForm((form) => ({ ...form, lastName: event.target.value }))}
              />
            </div>
            <InputField
              label="E-mail"
              type="email"
              value={editForm.email}
              onChange={(event) => setEditForm((form) => ({ ...form, email: event.target.value }))}
            />
            <InputField
              label="Nova senha (opcional)"
              type="password"
              placeholder="Deixe em branco para manter a atual"
              value={editForm.password}
              onChange={(event) => setEditForm((form) => ({ ...form, password: event.target.value }))}
            />
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="ghost" onClick={() => setEditTarget(null)}>
                Cancelar
              </Button>
              <Button type="submit" loading={saveProfile.isPending}>
                Salvar
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={detailTarget !== null} title="Detalhes do usuário" onClose={() => setDetailTarget(null)}>
        {detailTarget && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Nome</dt>
            <dd className="text-ink">{detailTarget.name} {detailTarget.lastName}</dd>
            <dt className="text-muted">E-mail</dt>
            <dd className="truncate text-ink">{detailTarget.email}</dd>
            <dt className="text-muted">Nível</dt>
            <dd className="text-ink">{PLAN_LABELS[detailTarget.level]}</dd>
            <dt className="text-muted">Status</dt>
            <dd className="text-ink">{detailTarget.status === 'A' ? 'Ativo' : 'Desativado'}</dd>
            <dt className="text-muted">Pagamento</dt>
            <dd className="text-ink">{detailTarget.paymentStatus ?? '—'}</dd>
            <dt className="text-muted">Gift expira</dt>
            <dd className="text-ink">
              {detailTarget.giftExpiresAt ? new Date(detailTarget.giftExpiresAt).toLocaleDateString('pt-BR') : '—'}
            </dd>
            <dt className="text-muted">Assinatura</dt>
            <dd className="text-ink">
              {subscription
                ? subscription.hasSubscription
                  ? `${subscription.plan ?? '—'} (${subscription.status ?? '—'})`
                  : 'Sem assinatura ativa'
                : 'Carregando…'}
            </dd>
            <dt className="text-muted">Criado em</dt>
            <dd className="text-ink">{new Date(detailTarget.createdAt).toLocaleDateString('pt-BR')}</dd>
          </dl>
        )}
      </Modal>

      <AlertDialog
        open={confirm !== null}
        variant="danger"
        loading={confirmLoading}
        title={confirmTitle}
        description={confirm ? `${confirm.user.name} ${confirm.user.lastName} · ${confirm.user.email}` : undefined}
        confirmLabel={confirm?.kind === 'deactivate' ? 'Desativar' : confirm?.kind === 'resetFree' ? 'Resetar' : 'Cancelar assinatura'}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return
          if (confirm.kind === 'deactivate') deactivate.mutate(confirm.user.email)
          else if (confirm.kind === 'resetFree') resetFree.mutate(confirm.user.email)
          else cancelSub.mutate(confirm.user.email)
        }}
      >
        <p className="text-sm text-muted">
          {confirm?.kind === 'deactivate'
            ? 'A conta será desativada e TODAS as sessões serão revogadas imediatamente.'
            : confirm?.kind === 'resetFree'
              ? 'O nível volta para "sem plano", a assinatura é cancelada e o pagamento marcado como cancelado.'
              : 'A assinatura será cancelada (cancelamento ao fim do período).'}
        </p>
      </AlertDialog>

      <AlertDialog
        open={bulkConfirmOpen}
        variant="danger"
        loading={bulkDeactivate.isPending}
        title="Desativar usuários selecionados?"
        description={`${selected.size} usuário(s): ${[...selected].slice(0, 8).join(', ')}${selected.size > 8 ? '…' : ''}`}
        confirmLabel="Desativar"
        onClose={() => {
          setBulkConfirmOpen(false)
          setBulkReason('')
        }}
        onConfirm={() =>
          bulkDeactivate.mutate({
            emails: [...selected],
            ...(bulkReason.trim() ? { reason: bulkReason.trim() } : {}),
          })
        }
      >
        <p className="text-sm text-muted">
          As contas serão desativadas e TODAS as sessões serão revogadas imediatamente.
        </p>
        <InputField
          label="Motivo (opcional)"
          placeholder="Ex: inadimplência, fraude, a pedido"
          value={bulkReason}
          onChange={(event) => setBulkReason(event.target.value)}
        />
      </AlertDialog>
    </div>
  )
}
