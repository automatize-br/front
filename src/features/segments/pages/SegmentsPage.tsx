import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Layers, Pencil, Plus, X } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import { planApi } from '../../../services/planApi.ts'
import { segmentApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { ISegment } from '../../../types/product.ts'

// ============================================================================
// Segmentos — nichos que organizam produtos e grupos (referência: vídeo f_004).
// Criação inline + tabela com editar/excluir + contador contra o limite do plano.
// ============================================================================

export default function SegmentsPage() {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const { data: segments, isLoading } = useQuery({
    queryKey: ['segments'],
    queryFn: segmentApi.getAll,
  })
  const { data: plan } = useQuery({
    queryKey: ['plan-limits'],
    queryFn: planApi.getLimits,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['segments'] })
    void queryClient.invalidateQueries({ queryKey: ['plan-limits'] })
  }

  const create = useMutation({
    mutationFn: () => segmentApi.create(name.trim()),
    onSuccess: () => {
      setName('')
      invalidate()
      toast.success('Segmento criado com sucesso!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const update = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) => segmentApi.update(id, { name: value.trim() }),
    onSuccess: () => {
      setEditingId(null)
      invalidate()
      toast.success('Segmento atualizado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => segmentApi.remove(id),
    onSuccess: () => {
      setDeletingId(null)
      invalidate()
      toast.success('Segmento excluído.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const limit = plan?.limits.segments
  const total = segments?.length ?? 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Segmentos</h1>
        <p className="mt-1 text-sm text-muted">
          Crie nichos específicos e organize seus produtos e grupos por estratégia.
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-info text-primary">
              <Layers className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Gerenciamento de Segmentos</h2>
              <p className="text-xs text-muted">Gerencie os seus segmentos.</p>
            </div>
          </div>
          {limit !== undefined && (
            <span className="whitespace-nowrap text-xs font-semibold text-muted">
              {total} / {limit} do plano
            </span>
          )}
        </div>

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim()) {
              toast.error('Informe o nome do segmento')
              return
            }
            create.mutate()
          }}
        >
          <div className="flex-1">
            <InputField
              placeholder="Nome do segmento (ex.: Moda Feminina)"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Button type="submit" loading={create.isPending} className="w-full shrink-0 sm:w-auto">
            <Plus className="size-4" aria-hidden />
            Adicionar
          </Button>
        </form>

        <div className="mt-5">
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-10 animate-pulse rounded bg-hover" />
              <div className="h-10 animate-pulse rounded bg-hover" />
            </div>
          ) : !segments || segments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line py-8 text-center text-sm text-muted">
              Nenhum segmento ainda. Crie o primeiro acima — ex.: "Geral", "Moda", "Casa e Decoração".
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2 font-semibold">Nome</th>
                  <th className="pb-2 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {segments.map((segment: ISegment) => (
                  <tr key={segment.segmentId} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5 text-ink">
                      {editingId === segment.segmentId ? (
                        <input
                          className="h-9 w-full max-w-xs rounded-lg border border-primary bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/30"
                          value={editingName}
                          onChange={(event) => setEditingName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              update.mutate({ id: segment.segmentId, value: editingName })
                            }
                            if (event.key === 'Escape') setEditingId(null)
                          }}
                          autoFocus
                        />
                      ) : (
                        segment.name
                      )}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        {editingId === segment.segmentId ? (
                          <>
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-lg text-success hover:bg-success/10"
                              aria-label="Salvar"
                              onClick={() => update.mutate({ id: segment.segmentId, value: editingName })}
                            >
                              <Check className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-hover"
                              aria-label="Cancelar edição"
                              onClick={() => setEditingId(null)}
                            >
                              <X className="size-4" aria-hidden />
                            </button>
                          </>
                        ) : deletingId === segment.segmentId ? (
                          <>
                            <span className="mr-1 text-xs text-muted">Excluir?</span>
                            <Button size="md" variant="danger" loading={remove.isPending} onClick={() => remove.mutate(segment.segmentId)}>
                              Sim
                            </Button>
                            <Button size="md" variant="ghost" onClick={() => setDeletingId(null)}>
                              Não
                            </Button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-lg text-warning hover:bg-warning/10"
                              aria-label={`Editar ${segment.name}`}
                              onClick={() => {
                                setEditingId(segment.segmentId)
                                setEditingName(segment.name)
                              }}
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="flex size-8 items-center justify-center rounded-lg text-danger hover:bg-danger/10"
                              aria-label={`Excluir ${segment.name}`}
                              onClick={() => setDeletingId(segment.segmentId)}
                            >
                              <X className="size-4" aria-hidden />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}
