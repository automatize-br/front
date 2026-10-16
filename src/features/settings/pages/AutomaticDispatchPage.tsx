import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { HelpCircle, PlayCircle, Save, Zap } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { automationApi } from '../../../services/automationApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { AutomationExecutionStatus, IAutomationRule, IAutomationRulePatch } from '../../../types/automation.ts'

// ============================================================================
// Disparo Automático — regra singleton (spec §27/§41): toggle mestre,
// janela/intervalos/produtos, distribuição por marketplace (soma 0 ou 100),
// execuções auditadas, pausar/retomar e "Executar agora".
// ============================================================================

const EXECUTION_BADGES: Record<
  AutomationExecutionStatus,
  { label: string; variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral' }
> = {
  RUNNING: { label: 'Executando', variant: 'info' },
  COMPLETED: { label: 'Concluída', variant: 'success' },
  PARTIAL: { label: 'Parcial', variant: 'warning' },
  FAILED: { label: 'Falhou', variant: 'danger' },
  SKIPPED: { label: 'Pulada', variant: 'neutral' },
}

interface DispatchForm {
  name: string
  startTime: string
  endTime: string
  minIntervalMinutes: string
  maxIntervalMinutes: string
  minProductsPerExecution: string
  maxProductsPerExecution: string
  distribution: Record<Marketplace, string>
  // '' = desligado (padrão 6h) · '1' | '7' | '30' dias (por produto×grupo)
  avoidRepeatDays: string
  templateId: string
  useAi: boolean
}

const AVOID_REPEAT_OPTIONS = [
  { value: '', label: 'Desligado (evita só 6h)' },
  { value: '1', label: '1 dia' },
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias (recomendado)' },
]

function fromRule(rule: IAutomationRule): DispatchForm {
  const distribution = {} as Record<Marketplace, string>
  for (const m of MARKETPLACES) distribution[m] = String(rule.marketplaceDistribution[m] ?? 0)
  return {
    name: rule.name,
    startTime: rule.startTime,
    endTime: rule.endTime,
    minIntervalMinutes: String(rule.minIntervalMinutes),
    maxIntervalMinutes: String(rule.maxIntervalMinutes),
    minProductsPerExecution: String(rule.minProductsPerExecution),
    maxProductsPerExecution: String(rule.maxProductsPerExecution),
    distribution,
    // Sem valor gravado → assume o RECOMENDADO (30 dias): evita a repetição da
    // mesma oferta no mesmo grupo. Salvar aplica; pode desligar/alterar.
    avoidRepeatDays: rule.schedule?.avoidRepeatDays ? String(rule.schedule.avoidRepeatDays) : '30',
    templateId: rule.templateId ?? '',
    useAi: rule.useAi,
  }
}

function distributionSum(form: DispatchForm): number {
  return MARKETPLACES.reduce((total, m) => total + (Number.parseInt(form.distribution[m], 10) || 0), 0)
}

function validate(form: DispatchForm): string | null {
  const sum = distributionSum(form)
  if (sum !== 0 && sum !== 100) return `A distribuição soma ${sum}% — precisa ser 0 (livre) ou 100%.`
  for (const m of MARKETPLACES) {
    const value = Number.parseInt(form.distribution[m], 10)
    if (!Number.isInteger(value) || value < 0 || value > 100) return `Percentual inválido para ${MARKETPLACE_LABELS[m]}.`
  }
  if (!form.name.trim()) return 'Informe um nome para a regra.'
  if (form.startTime >= form.endTime) return 'O horário inicial deve ser antes do final.'
  if (Number(form.minIntervalMinutes) > Number(form.maxIntervalMinutes)) return 'Intervalo mínimo deve ser ≤ máximo.'
  if (Number(form.minProductsPerExecution) > Number(form.maxProductsPerExecution)) {
    return 'Mínimo de produtos deve ser ≤ máximo.'
  }
  return null
}

function toPayload(form: DispatchForm): IAutomationRulePatch {
  const distribution = {} as Record<Marketplace, number>
  for (const m of MARKETPLACES) distribution[m] = Number.parseInt(form.distribution[m], 10) || 0
  return {
    name: form.name.trim(),
    startTime: form.startTime,
    endTime: form.endTime,
    minIntervalMinutes: Number(form.minIntervalMinutes),
    maxIntervalMinutes: Number(form.maxIntervalMinutes),
    minProductsPerExecution: Number(form.minProductsPerExecution),
    maxProductsPerExecution: Number(form.maxProductsPerExecution),
    marketplaceDistribution: distribution,
    // null = desliga (volta ao padrão de 6h). A API aceita null e grava.
    schedule: { avoidRepeatDays: form.avoidRepeatDays ? (Number(form.avoidRepeatDays) as 1 | 7 | 30) : null },
    templateId: form.templateId || null,
    useAi: form.useAi,
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export default function AutomaticDispatchPage() {
  const queryClient = useQueryClient()
  const initialized = useRef(false)
  const [form, setForm] = useState<DispatchForm | null>(null)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['automation'],
    queryFn: automationApi.getRule,
  })
  const { data: templates } = useQuery({
    queryKey: ['templates'],
    queryFn: templateApi.getAll,
  })

  useEffect(() => {
    if (!data || initialized.current) return
    setForm(fromRule(data.rule))
    initialized.current = true
  }, [data])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['automation'] })
  }

  const save = useMutation({
    mutationFn: (patch: IAutomationRulePatch) => automationApi.saveRule(patch),
    onSuccess: (rule) => {
      setForm(fromRule(rule))
      invalidate()
      toast.success('Disparo automático salvo!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggleEnabled = useMutation({
    mutationFn: (enabled: boolean) => (enabled ? automationApi.resume() : automationApi.pause()),
    onSuccess: (rule) => {
      invalidate()
      toast.success(rule.enabled ? 'Disparo automático retomado.' : 'Disparo automático pausado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const testRun = useMutation({
    mutationFn: automationApi.testRun,
    onSuccess: (execution) => {
      invalidate()
      if (execution.status === 'FAILED') {
        toast.error(`Execução falhou: ${execution.error?.message ?? 'erro desconhecido'}`)
      } else if (execution.status === 'SKIPPED') {
        toast.warning('Execução ignorada — nenhum produto elegível agora.')
      } else {
        toast.success(`Execução concluída — ${execution.scheduledCount} disparo(s) agendado(s).`)
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (isError && !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-ink">Disparo Automático</h1>
        <div className="rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
          <p>Não foi possível carregar a configuração de automação. Verifique sua conexão e tente novamente.</p>
          <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
            Tentar novamente
          </Button>
        </div>
      </div>
    )
  }

  if (isLoading || !form || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-ink">Disparo Automático</h1>
        <div className="h-40 animate-pulse rounded-lg bg-hover" />
      </div>
    )
  }

  const rule = data.rule
  const sum = distributionSum(form)
  const sumOk = sum === 0 || sum === 100
  const error = validate(form)

  function handleSave() {
    if (!form) return
    const validationError = validate(form)
    if (validationError) {
      toast.error(validationError)
      return
    }
    save.mutate(toPayload(form))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Disparo Automático</h1>
          <p className="mt-1 text-sm text-muted">
            Envie ofertas sozinho, dentro da sua janela, com intervalos e produtos sorteados. Toda execução fica
            auditada.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={rule.enabled ? 'success' : 'neutral'}>{rule.enabled ? 'Ativado' : 'Pausado'}</Badge>
          <Badge variant="info">Próxima: {formatDateTime(rule.nextExecutionAt)}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-5 p-6">
            <div className="flex items-center justify-between gap-4 border-b border-line-strong pb-4">
              <div>
                <p className="text-sm font-bold text-ink">Disparo automático</p>
                <p className="mt-0.5 text-xs text-muted">
                  Ligue para ativar os ciclos automáticos na janela configurada.
                </p>
              </div>
              <Toggle
                checked={rule.enabled}
                onChange={(checked) => toggleEnabled.mutate(checked)}
                disabled={toggleEnabled.isPending}
                label="Disparo automático"
              />
            </div>

            <InputField
              label="Nome da regra"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              maxLength={80}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <InputField
                label="Horário de início"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
              <InputField
                label="Horário de fim"
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
              <InputField
                label="Intervalo mínimo (min)"
                type="number"
                min={1}
                max={1440}
                value={form.minIntervalMinutes}
                onChange={(e) => setForm({ ...form, minIntervalMinutes: e.target.value })}
              />
              <InputField
                label="Intervalo máximo (min)"
                type="number"
                min={1}
                max={1440}
                value={form.maxIntervalMinutes}
                onChange={(e) => setForm({ ...form, maxIntervalMinutes: e.target.value })}
              />
              <InputField
                label="Mín. produtos por execução"
                type="number"
                min={1}
                max={50}
                value={form.minProductsPerExecution}
                onChange={(e) => setForm({ ...form, minProductsPerExecution: e.target.value })}
              />
              <InputField
                label="Máx. produtos por execução"
                type="number"
                min={1}
                max={50}
                value={form.maxProductsPerExecution}
                onChange={(e) => setForm({ ...form, maxProductsPerExecution: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink">Evitar repetidos</label>
              <Select
                aria-label="Evitar repetidos"
                className="h-11"
                value={form.avoidRepeatDays}
                onChange={(e) => setForm({ ...form, avoidRepeatDays: e.target.value })}
                options={AVOID_REPEAT_OPTIONS}
              />
              <p className="mt-1 text-xs text-muted">
                Não repete a mesma oferta no MESMO grupo por este período. Desligado = carência padrão de 6h.
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-ink">Distribuição por plataforma (%)</label>
                <Badge variant={sumOk ? 'success' : 'danger'}>
                  Soma: {sum}% {sumOk ? '✓' : '— precisa ser 0 ou 100'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {MARKETPLACES.map((m) => (
                  <InputField
                    key={m}
                    label={MARKETPLACE_LABELS[m]}
                    type="number"
                    min={0}
                    max={100}
                    value={form.distribution[m]}
                    onChange={(e) => setForm({ ...form, distribution: { ...form.distribution, [m]: e.target.value } })}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">
                0 em tudo = sorteio livre entre todas as plataformas. Caso contrário, some exatamente 100%.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="dispatch-template" className="mb-1.5 block text-sm font-medium text-ink">
                  Template de mensagem
                </label>
                <select
                  id="dispatch-template"
                  value={form.templateId}
                  onChange={(e) => setForm({ ...form, templateId: e.target.value })}
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Automático (por marketplace)</option>
                  {(templates ?? []).map((template) => (
                    <option key={template.templateId} value={template.templateId}>
                      {template.name}
                      {template.marketplace ? ` — ${MARKETPLACE_LABELS[template.marketplace]}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-3 text-sm text-ink">
                  <Toggle
                    checked={form.useAi}
                    onChange={(checked) => setForm({ ...form, useAi: checked })}
                    label="Aprimorar a mensagem automaticamente"
                  />
                  Aprimorar a mensagem automaticamente
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong pt-4">
              <Button
                variant="outline"
                onClick={() => testRun.mutate()}
                loading={testRun.isPending}
                disabled={Boolean(error)}
              >
                <PlayCircle className="mr-1.5 size-4" aria-hidden />
                Executar agora
              </Button>
              <Button onClick={handleSave} loading={save.isPending} disabled={Boolean(error)}>
                <Save className="mr-1.5 size-4" aria-hidden />
                Salvar
              </Button>
            </div>
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2">
              <HelpCircle className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold text-ink">Como funciona?</h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-muted">
              <li>1. Dentro da janela (início–fim, no seu fuso), um ciclo é disparado a cada intervalo sorteado.</li>
              <li>
                2. Os produtos são escolhidos pela distribuição das plataformas. A mesma oferta não repete no mesmo
                grupo: pela carência configurada em <b>Evitar repetidos</b> (ou 6h quando desligado).
              </li>
              <li>3. Os envios são agendados com intervalos entre o mínimo e o máximo configurados.</li>
              <li>4. O robô (a cada 15 min) despacha o que estiver na hora e marca como realizado.</li>
              <li>5. Cada ciclo vira uma execução auditada — produtos, grupos e resultado.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">
              Dica: use o <strong>Grupo de Automação</strong> para ligar/desligar e enviar produtos por comando no
              WhatsApp.
            </p>
          </Card>

          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2">
              <Zap className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold text-ink">Execuções recentes</h2>
            </div>
            {data.executions.length === 0 ? (
              <p className="text-xs text-muted">
                Nenhuma execução ainda. Use “Executar agora” para rodar um ciclo completo agora.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.executions.map((execution) => {
                  const badge = EXECUTION_BADGES[execution.status]
                  return (
                    <li key={execution.executionId} className="rounded-lg border border-line-strong p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <span className="text-[11px] text-muted">{formatDateTime(execution.startedAt)}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        {execution.testRun ? 'Manual · ' : ''}
                        {execution.selectedProductIds.length} produto(s) · {execution.selectedGroupIds.length} grupo(s)
                        {execution.scheduledCount > 0 ? ` · ${execution.scheduledCount} agendado(s)` : ''}
                      </p>
                      {execution.error && (
                        <p className="mt-1 text-xs font-medium text-danger">
                          {execution.error.code}: {execution.error.message}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
