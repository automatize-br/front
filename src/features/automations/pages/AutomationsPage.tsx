import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bot, Pencil, Plus, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { automationApi } from '../../../services/automationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import SendLimitBanner from '../../plans/components/SendLimitBanner.tsx'
import { describeLastExecution, formatRelativeTime } from '../helpers/executionReason.ts'

// ============================================================================
// Automações (F5) — múltiplas por usuário: criar, ativar/desativar, renomear,
// remover. O editor completo (janela/intervalos/distribuição) reusa a regra.
// ============================================================================

const TONE_CLASS: Record<string, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
}

export default function AutomationsPage() {
  const queryClient = useQueryClient()
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const { data: rules, isLoading, isError, refetch } = useQuery({
    queryKey: ['automations'],
    queryFn: automationApi.listRules,
  })

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['automations'] })

  const create = useMutation({
    mutationFn: (name: string) => automationApi.createRule({ name }),
    onSuccess: () => {
      setNewName('')
      invalidate()
      toast.success('Automação criada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => automationApi.updateRuleById(id, { name }),
    onSuccess: () => {
      setEditingId(null)
      invalidate()
      toast.success('Automação renomeada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      automationApi.updateRuleById(id, { enabled }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => automationApi.deleteRuleById(id),
    onSuccess: () => {
      invalidate()
      toast.success('Automação removida.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <Bot className="size-6 text-primary" aria-hidden />
          Automações
        </h1>
        <p className="mt-1 text-sm text-muted">
          Crie automações de envio de ofertas para seus grupos. Cada automação tem sua própria janela e intervalos.
        </p>
      </div>

      {/* Limite de disparos: aviso INFORMATIVO — a automação não é bloqueada. */}
      <SendLimitBanner context="automation" />

      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <InputField
              label="Nova automação"
              placeholder="Ex.: Promoções da manhã"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
          <Button
            disabled={newName.trim().length < 2 || create.isPending}
            loading={create.isPending}
            onClick={() => create.mutate(newName.trim())}
          >
            <Plus className="size-4" aria-hidden />
            Criar automação
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Bot}
          title="Não foi possível carregar as automações"
          description="Houve um erro ao buscar as automações. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : !rules || rules.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="Nenhuma automação criada"
          description="Crie sua primeira automação para disparar ofertas automaticamente."
        />
      ) : (
        <Card className="divide-y divide-line">
          {rules.map((rule) => {
            const lastExecution = describeLastExecution(rule.lastExecution)
            return (
            <div key={rule.automationRuleId} className="flex items-center justify-between gap-4 p-4">
              {editingId === rule.automationRuleId ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    value={editingName}
                    onChange={(event) => setEditingName(event.target.value)}
                    className="h-9 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-primary"
                  />
                  <Button
                    disabled={editingName.trim().length < 2}
                    loading={rename.isPending}
                    onClick={() => rename.mutate({ id: rule.automationRuleId, name: editingName.trim() })}
                  >
                    Salvar
                  </Button>
                  <Button variant="ghost" onClick={() => setEditingId(null)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <Toggle
                      checked={rule.enabled}
                      onChange={(checked) => toggle.mutate({ id: rule.automationRuleId, enabled: checked })}
                      label={`Ativar ${rule.name}`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{rule.name}</p>
                      <Badge variant={rule.enabled ? 'success' : 'neutral'}>
                        {rule.enabled ? 'Ativa' : 'Pausada'}
                      </Badge>
                      {rule.enabled && lastExecution && (
                        <p className={`mt-1 text-xs ${TONE_CLASS[lastExecution.tone] ?? 'text-muted'}`}>
                          <span className="font-medium">{lastExecution.title}</span>
                          <span className="text-muted">
                            {' '}
                            · {formatRelativeTime(rule.lastExecution?.at)} — {lastExecution.detail}
                          </span>
                        </p>
                      )}
                      {rule.enabled && rule.groupOverlap && (
                        <p className="mt-1 text-xs text-warning">
                          {rule.groupOverlap.sharedGroups} grupo(s) também recebem as Ofertas Automáticas — as duas
                          automações disputam o mesmo intervalo entre envios.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Renomear automação"
                      className="rounded-lg p-2 text-muted hover:bg-hover hover:text-ink"
                      onClick={() => {
                        setEditingId(rule.automationRuleId)
                        setEditingName(rule.name)
                      }}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label="Remover automação"
                      className="rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger"
                      onClick={() => {
                        if (window.confirm('Remover esta automação?')) remove.mutate(rule.automationRuleId)
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </>
              )}
            </div>
            )
          })}
        </Card>
      )}
    </div>
  )
}
