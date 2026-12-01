import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Layers, Pencil, Plus, ShoppingBag, Trash2, Wifi } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { planApi } from '../../../services/planApi.ts'
import { productApi } from '../../../services/productApi.ts'
import { showcaseApi } from '../../../services/showcaseApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { IShowcase } from '../../../types/showcase.ts'

// ============================================================================
// Vitrines — criar/renomear/remover (nome). Quota = limite efetivo de números.
// ============================================================================

export default function ShowcasesPage() {
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [managing, setManaging] = useState<IShowcase | null>(null)
  const [selectedProducts, setSelectedProducts] = useState<string[]>([])

  const { data: showcases, isLoading, isError, refetch } = useQuery({
    queryKey: ['showcases'],
    queryFn: showcaseApi.list,
  })
  const { data: limits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['showcases'] })

  const create = useMutation({
    mutationFn: (name: string) => showcaseApi.create(name),
    onSuccess: () => {
      setNewName('')
      invalidate()
      toast.success('Vitrine criada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => showcaseApi.rename(id, name),
    onSuccess: () => {
      setEditingId(null)
      invalidate()
      toast.success('Vitrine renomeada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => showcaseApi.remove(id),
    onSuccess: () => {
      invalidate()
      toast.success('Vitrine removida.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const { data: catalog, isLoading: catalogLoading, isError: catalogError, refetch: refetchCatalog } = useQuery({
    queryKey: ['products', 'showcase-manage'],
    queryFn: () => productApi.getAll({ limit: 100 }),
    enabled: managing !== null,
  })

  const saveProducts = useMutation({
    mutationFn: ({ id, productIds }: { id: string; productIds: string[] }) => showcaseApi.setProducts(id, productIds),
    onSuccess: () => {
      invalidate()
      setManaging(null)
      toast.success('Ofertas da vitrine atualizadas.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function openManage(showcase: IShowcase) {
    setSelectedProducts(showcase.productIds)
    setManaging(showcase)
  }

  function toggleProduct(productId: string) {
    setSelectedProducts((current) =>
      current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId],
    )
  }

  const effective = limits?.effectiveWhatsappConnections ?? 0
  const count = showcases?.length ?? 0
  const noQuota = effective <= 0
  const atLimit = !noQuota && count >= effective
  const blocked = noQuota || atLimit

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <Layers className="size-6 text-primary" aria-hidden />
            Vitrines
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cada vitrine é um perfil de ofertas vinculado a uma conexão de WhatsApp.
          </p>
        </div>
        {limits && (
          <Badge variant="info">
            <Wifi className="size-3.5" aria-hidden />
            {count} de {effective} vitrines
          </Badge>
        )}
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <InputField
              label="Nova vitrine"
              placeholder="Ex.: Achadinhos da semana"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
          <Button
            disabled={newName.trim().length < 2 || blocked || create.isPending}
            loading={create.isPending}
            onClick={() => create.mutate(newName.trim())}
          >
            <Plus className="size-4" aria-hidden />
            Criar vitrine
          </Button>
        </div>
        {noQuota ? (
          <p className="mt-2 text-xs text-muted">
            Você precisa de um plano ativo para criar vitrines.
          </p>
        ) : atLimit ? (
          <p className="mt-2 text-xs text-muted">
            Você atingiu o limite de vitrines. Adicione mais números de WhatsApp na Loja.
          </p>
        ) : null}
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Layers}
          title="Não foi possível carregar as vitrines"
          description="Houve um erro ao buscar as vitrines. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : !showcases || showcases.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Nenhuma vitrine criada"
          description="Crie sua primeira vitrine para organizar as ofertas por perfil."
        />
      ) : (
        <Card className="divide-y divide-line">
          {showcases.map((showcase) => (
            <div key={showcase.showcaseId} className="flex items-center justify-between gap-4 p-4">
              {editingId === showcase.showcaseId ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    value={editingName}
                    onChange={(event) => setEditingName(event.target.value)}
                    className="h-9 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-primary"
                  />
                  <Button
                    size="md"
                    loading={rename.isPending}
                    disabled={editingName.trim().length < 2}
                    onClick={() => rename.mutate({ id: showcase.showcaseId, name: editingName.trim() })}
                  >
                    Salvar
                  </Button>
                  <Button variant="ghost" size="md" onClick={() => setEditingId(null)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{showcase.name}</p>
                    <Badge variant="neutral">{showcase.productIds.length} oferta(s)</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-info"
                      onClick={() => openManage(showcase)}
                    >
                      <ShoppingBag className="size-4" aria-hidden />
                      Ofertas
                    </button>
                    <button
                      type="button"
                      aria-label="Renomear vitrine"
                      className="rounded-lg p-2 text-muted hover:bg-hover hover:text-ink"
                      onClick={() => {
                        setEditingId(showcase.showcaseId)
                        setEditingName(showcase.name)
                      }}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label="Remover vitrine"
                      className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger"
                      onClick={() => {
                        if (window.confirm('Remover esta vitrine?')) remove.mutate(showcase.showcaseId)
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </Card>
      )}

      <Modal
        open={managing !== null}
        title={managing ? `Ofertas de "${managing.name}"` : 'Ofertas da vitrine'}
        description="Selecione as ofertas do seu catálogo que pertencem a esta vitrine."
        onClose={() => setManaging(null)}
        className="max-h-[80vh] overflow-y-auto"
      >
        {catalogError ? (
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>Não foi possível carregar o catálogo.</span>
            <Button variant="ghost" className="h-7 px-2" onClick={() => void refetchCatalog()}>
              Tentar novamente
            </Button>
          </div>
        ) : catalogLoading ? (
          <Skeleton className="h-24" />
        ) : (catalog?.items ?? []).length === 0 ? (
          <p className="text-sm text-muted">
            Você ainda não tem ofertas no catálogo. Adicione via Conversão de Link.
          </p>
        ) : (
          <>
            <ul className="max-h-[50vh] space-y-1 overflow-y-auto">
              {(catalog?.items ?? []).map((product) => (
                <li key={product.productId}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-hover">
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--color-primary)]"
                      checked={selectedProducts.includes(product.productId)}
                      onChange={() => toggleProduct(product.productId)}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{product.title}</span>
                    <span className="text-xs text-muted">{MARKETPLACE_LABELS[product.marketplace]}</span>
                    {product.currentPrice !== null && (
                      <span className="text-xs text-muted">{formatBRL(product.currentPrice)}</span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs text-muted">{selectedProducts.length} selecionada(s)</span>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setManaging(null)}>
                  Cancelar
                </Button>
                <Button
                  loading={saveProducts.isPending}
                  onClick={() => managing && saveProducts.mutate({ id: managing.showcaseId, productIds: selectedProducts })}
                >
                  Salvar
                </Button>
              </div>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
