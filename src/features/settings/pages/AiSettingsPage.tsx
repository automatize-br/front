import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Info, PlugZap, Save, Sparkles, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { aiApi } from '../../../services/aiApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { AI_PROVIDERS, AI_PROVIDER_LABELS } from '../../../types/ai.ts'
import type { AiProviderName, IAiConfigSave } from '../../../types/ai.ts'
import { SECRET_MASK } from '../../../types/marketplace.ts'

// ============================================================================
// IA — config por usuário (provider/modelo/chave mascarada) + teste de
// conexão. A chave real nunca é exibida; deixar em branco preserva a atual.
// ============================================================================

interface AiForm {
  provider: AiProviderName
  model: string
  baseUrl: string
  apiKey: string
  active: boolean
}

const EMPTY_FORM: AiForm = { provider: 'openai', model: '', baseUrl: '', apiKey: '', active: true }

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export default function AiSettingsPage() {
  const queryClient = useQueryClient()
  const initialized = useRef(false)
  const [form, setForm] = useState<AiForm>(EMPTY_FORM)
  const [removing, setRemoving] = useState(false)

  const configQuery = useQuery({
    queryKey: ['ai-config'],
    queryFn: aiApi.getConfig,
  })

  const config = configQuery.data?.config

  useEffect(() => {
    if (!config || initialized.current) return
    setForm({
      provider: config.provider,
      model: config.model,
      baseUrl: config.baseUrl ?? '',
      apiKey: '',
      active: config.active,
    })
    initialized.current = true
  }, [config])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['ai-config'] })
  }

  const save = useMutation({
    mutationFn: () => {
      const payload: IAiConfigSave = {
        provider: form.provider,
        model: form.model.trim(),
        active: form.active,
        ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
        ...(form.baseUrl.trim() ? { baseUrl: form.baseUrl.trim() } : {}),
      }
      return aiApi.saveConfig(payload)
    },
    onSuccess: () => {
      invalidate()
      setForm((current) => ({ ...current, apiKey: '' }))
      toast.success('Configuração de IA salva!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const test = useMutation({
    mutationFn: aiApi.testConnection,
    onSuccess: (result) => {
      invalidate()
      const scope = result.scope === 'user' ? 'sua chave' : 'IA do sistema'
      toast.success(`Conexão OK — ${result.provider} / ${result.model} (${scope}).`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: aiApi.removeConfig,
    onSuccess: () => {
      setRemoving(false)
      initialized.current = false
      setForm(EMPTY_FORM)
      invalidate()
      toast.success('Configuração de IA removida — usando IA do sistema quando disponível.')
    },
    onError: (error) => {
      setRemoving(false)
      toast.error(toApiError(error).message)
    },
  })

  const needsBaseUrl = form.provider === 'custom'
  const invalidUrl = needsBaseUrl && form.baseUrl.trim() !== '' && !/^https?:\/\/.+/.test(form.baseUrl.trim())
  const canSave =
    form.model.trim() !== '' && (!needsBaseUrl || form.baseUrl.trim() !== '') && !invalidUrl && !save.isPending

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Inteligência Artificial</h1>
          <p className="mt-1 text-sm text-muted">
            Configure seu provedor de IA para melhorar templates e gerar mensagens de oferta.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={config?.active ? 'success' : configQuery.isError ? 'danger' : 'neutral'}>
            {config ? 'Chave configurada' : configQuery.isError ? 'Erro ao carregar' : 'Sem chave própria'}
          </Badge>
          {config?.lastTestAt && <Badge variant="info">Teste: {formatDateTime(config.lastTestAt)}</Badge>}
        </div>
      </div>

      {configQuery.isLoading ? (
        <div className="h-64 animate-pulse rounded-lg bg-hover" />
      ) : configQuery.isError ? (
        <div className="rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
          <p>Não foi possível carregar sua configuração de IA. Verifique sua conexão e tente novamente.</p>
          <Button variant="outline" className="mt-3" onClick={() => void configQuery.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!config && configQuery.data?.systemAvailable && (
            <Card className="flex items-start gap-3 border-info/30 bg-info/5 p-4">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p className="text-sm text-muted">
                Você ainda não configurou sua própria chave. Se o servidor tiver uma chave padrão (IA do sistema),
                os recursos de IA funcionam com ela. Configure abaixo para usar <strong>seu</strong> provedor.
              </p>
            </Card>
          )}

          <Card className="space-y-5 p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold text-ink">Provedor de IA</h2>
            </div>

            <div>
              <label htmlFor="ai-provider" className="mb-1.5 block text-sm font-medium text-ink">
                Provedor
              </label>
              <select
                id="ai-provider"
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value as AiProviderName })}
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                {AI_PROVIDERS.map((provider) => (
                  <option key={provider} value={provider}>
                    {AI_PROVIDER_LABELS[provider]}
                  </option>
                ))}
              </select>
            </div>

            <InputField
              label="Modelo"
              placeholder={form.provider === 'custom' ? 'Ex: dev, gpt-4o-mini…' : 'Ex: gpt-4o-mini'}
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              hint="Obrigatório — exatamente como o provedor nomeia o modelo."
            />

            <InputField
              label={needsBaseUrl ? 'Base URL (obrigatória no modo custom)' : 'Base URL (opcional)'}
              placeholder="https://api.seuprovedor.com/v1"
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
              error={invalidUrl ? 'Informe uma URL válida começando com http://' : null}
              hint="Deixe vazio para usar o endpoint padrão do provedor."
            />

            <InputField
              label="Chave de API"
              type="password"
              showPasswordToggle
              placeholder={config?.apiKeyMasked === SECRET_MASK || config?.apiKeyMasked ? SECRET_MASK : 'sk-…'}
              value={form.apiKey}
              onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
              autoComplete="off"
              hint={
                config
                  ? 'Sua chave está salva. Digite uma nova para trocar; deixe em branco para manter.'
                  : 'Obrigatório na primeira configuração.'
              }
            />

            <label className="flex items-center gap-3 text-sm text-ink">
              <Toggle checked={form.active} onChange={(checked) => setForm({ ...form, active: checked })} label="IA ativa" />
              Usar IA nas mensagens (quando o template pedir)
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong pt-4">
              <div className="flex gap-3">
                {config && (
                  <Button variant="outline" onClick={() => setRemoving(true)}>
                    <Trash2 className="mr-1.5 size-4" aria-hidden />
                    Remover
                  </Button>
                )}
                <Button variant="outline" onClick={() => test.mutate()} loading={test.isPending}>
                  <PlugZap className="mr-1.5 size-4" aria-hidden />
                  Testar conexão
                </Button>
              </div>
              <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!canSave}>
                <Save className="mr-1.5 size-4" aria-hidden />
                Salvar
              </Button>
            </div>
          </Card>
        </>
      )}

      <Modal
        open={removing}
        title="Remover configuração de IA?"
        description="Você voltará a usar a IA do sistema (se o servidor tiver uma chave padrão)."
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
