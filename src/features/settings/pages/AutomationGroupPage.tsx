import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { MessageSquareText, Save, Trash2, Users } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { automationApi } from '../../../services/automationApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'

// ============================================================================
// Grupo de Automação — grupo WhatsApp "controle remoto" (spec §46): seleção
// de conta+grupo + documentação dos comandos reconhecidos pelo webhook.
// ============================================================================

const COMMANDS: { command: string; example: string; description: string }[] = [
  {
    command: 'enviar_produto.com <link>',
    example: 'enviar_produto.com https://shopee.com.br/abc123',
    description: 'Envia a oferta do produto para os grupos de disparo imediatamente.',
  },
  {
    command: 'preview: <link>',
    example: 'preview: https://shopee.com.br/abc123',
    description: 'Mostra como ficaria a mensagem sem enviar.',
  },
  {
    command: 'converter: <link>',
    example: 'converter: https://shopee.com.br/abc123',
    description: 'Converte o link em link de afiliado e responde no grupo.',
  },
  {
    command: 'envio_automatico_on',
    example: 'envio_automatico_on',
    description: 'Ativa o disparo automático.',
  },
  {
    command: 'envio_automatico_off',
    example: 'envio_automatico_off',
    description: 'Pausa o disparo automático.',
  },
]

interface GroupForm {
  accountId: string | null
  groupId: string
  active: boolean
}

const EMPTY_FORM: GroupForm = { accountId: null, groupId: '', active: true }

export default function AutomationGroupPage() {
  const queryClient = useQueryClient()
  const initialized = useRef(false)
  const [form, setForm] = useState<GroupForm>(EMPTY_FORM)
  const [removing, setRemoving] = useState(false)

  const configQuery = useQuery({
    queryKey: ['automation-group'],
    queryFn: automationApi.getGroupConfig,
  })
  const accountsQuery = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: whatsappApi.listAccounts,
  })
  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data])
  const groupsQuery = useQuery({
    queryKey: ['automation-group-options', form.accountId],
    queryFn: () => groupApi.list({ whatsappAccountId: form.accountId ?? '', limit: 100 }),
    enabled: Boolean(form.accountId),
  })

  const groupConfigData = configQuery.data
  const config = groupConfigData?.config

  useEffect(() => {
    if (!groupConfigData?.config || initialized.current) return
    const saved = groupConfigData.config
    setForm({ accountId: saved.whatsappAccountId, groupId: saved.groupId, active: saved.active })
    initialized.current = true
  }, [groupConfigData])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['automation-group'] })
    void queryClient.invalidateQueries({ queryKey: ['automation'] })
  }

  const save = useMutation({
    mutationFn: () => {
      if (!form.accountId) throw new Error('Selecione uma conta WhatsApp')
      return automationApi.setGroupConfig({
        whatsappAccountId: form.accountId,
        groupId: form.groupId,
        active: form.active,
      })
    },
    onSuccess: () => {
      invalidate()
      toast.success('Grupo de Automação salvo!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: automationApi.removeGroupConfig,
    onSuccess: () => {
      setRemoving(false)
      initialized.current = false
      setForm((current) => ({ ...current, groupId: '' }))
      invalidate()
      toast.success('Grupo de Automação removido.')
    },
    onError: (error) => {
      setRemoving(false)
      toast.error(toApiError(error).message)
    },
  })

  const groups = groupsQuery.data?.items ?? []
  const connected = accounts.filter((account) => account.status === 'CONNECTED')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Grupo de Automação</h1>
          <p className="mt-1 text-sm text-muted">
            Escolha um grupo como “controle remoto”: envie comandos por lá e o robô executa na hora.
          </p>
        </div>
        <Badge variant={config?.active ? 'success' : 'neutral'}>
          {config?.active ? 'Configurado e ativo' : config ? 'Configurado (inativo)' : 'Não configurado'}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-5 p-6 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" aria-hidden />
            <h2 className="text-sm font-bold text-ink">Conta WhatsApp e grupo</h2>
          </div>

          {accountsQuery.isLoading ? (
            <div className="h-24 animate-pulse rounded-lg bg-hover" />
          ) : accountsQuery.isError ? (
            <div className="rounded-lg border border-dashed border-line-strong p-4 text-sm text-muted">
              Não foi possível carregar as contas WhatsApp. Verifique sua conexão e tente novamente.
              <div className="mt-3">
                <Button variant="outline" onClick={() => void accountsQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            </div>
          ) : connected.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line-strong p-4 text-sm text-muted">
              Nenhuma conta WhatsApp conectada. Conecte uma conta em <strong>WhatsApp</strong> antes de configurar o
              grupo de automação.
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="automation-account" className="mb-1.5 block text-sm font-medium text-ink">
                  Conta WhatsApp
                </label>
                <select
                  id="automation-account"
                  value={form.accountId ?? ''}
                  onChange={(event) => setForm((current) => ({ ...current, accountId: event.target.value, groupId: '' }))}
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="" disabled>
                    Selecione a conta
                  </option>
                  {connected.map((account) => (
                    <option key={account.whatsappAccountId} value={account.whatsappAccountId}>
                      {account.displayName ?? account.instanceName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="automation-group" className="mb-1.5 block text-sm font-medium text-ink">
                  Grupo
                </label>
                <select
                  id="automation-group"
                  value={form.groupId}
                  onChange={(event) => setForm((current) => ({ ...current, groupId: event.target.value }))}
                  disabled={!form.accountId || groupsQuery.isLoading}
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
                >
                  <option value="">{groupsQuery.isLoading ? 'Carregando grupos…' : 'Selecione o grupo'}</option>
                  {groups.map((group) => (
                    <option key={group.groupId} value={group.groupId}>
                      {group.name} ({group.participantCount} participantes)
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-muted">
                  O robô só responde comandos vindos deste grupo.{' '}
                  {groups.length > 0 ? `${groups.length} grupo(s) na conta.` : ''}
                </p>
              </div>

              <label className="flex items-center gap-3 text-sm text-ink">
                <Toggle
                  checked={form.active}
                  onChange={(checked) => setForm((current) => ({ ...current, active: checked }))}
                  label="Ativo"
                />
                Ativar os comandos deste grupo
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong pt-4">
                {config && (
                  <Button variant="danger" onClick={() => setRemoving(true)}>
                    <Trash2 className="mr-1.5 size-4" aria-hidden />
                    Remover
                  </Button>
                )}
                <Button
                  className={config ? '' : 'ml-auto'}
                  onClick={() => save.mutate()}
                  loading={save.isPending}
                  disabled={!form.accountId || !form.groupId}
                >
                  <Save className="mr-1.5 size-4" aria-hidden />
                  Salvar
                </Button>
              </div>
            </>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquareText className="size-4 text-primary" aria-hidden />
            <h2 className="text-sm font-bold text-ink">Comandos no grupo</h2>
          </div>
          <ul className="space-y-4">
            {COMMANDS.map((item) => (
              <li key={item.command}>
                <code className="block rounded bg-hover px-2 py-1 text-xs font-semibold text-ink">{item.example}</code>
                <p className="mt-1 text-xs text-muted">{item.description}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            Mensagens comuns no grupo são ignoradas. Comandos de outros grupos não têm efeito — somente o grupo
            configurado aqui é reconhecido.
          </p>
        </Card>
      </div>

      <Modal
        open={removing}
        title="Remover Grupo de Automação?"
        description="Os comandos enviados no grupo deixam de funcionar até configurar outro."
        onClose={() => setRemoving(false)}
      >
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setRemoving(false)}>
            Cancelar
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
            Remover
          </Button>
        </div>
      </Modal>
    </div>
  )
}
