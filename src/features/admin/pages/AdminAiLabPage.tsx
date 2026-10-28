import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Brain, Cpu, FlaskConical, Play, RefreshCw, ShieldAlert } from 'lucide-react'

import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import AiExtractorConfigCard from '../components/AiExtractorConfigCard.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type {
  AiAdjMode,
  IAiExtractorConfig,
  IAiExtractorConfigInput,
  IAiExtractorConfigTestResult,
  IAiExtractorModel,
  IAiExtractorStatus,
} from '../../../types/admin.ts'

// ============================================================================
// Laboratório de IA — ADMIN. Observa o microserviço de adjudicação
// (`ai-extractor-api`), gerencia o modelo e executa um pack de teste.
// A IA NÃO gera valores: só escolhe IDs de candidatos que já vêm no pack.
// ============================================================================

const SAMPLE_PACK = {
  packVersion: '1',
  marketplace: 'amazon',
  packHash: null,
  cards: [
    {
      cardId: 'c1',
      host: 'amazon.com.br',
      titleCandidates: [
        { id: 't1', text: 'Fone Bluetooth JBL Tune 510BT' },
        { id: 't2', text: 'Fone de ouvido sem fio JBL Tune 510BT original' },
      ],
      priceCandidates: [
        { id: 'p1', text: 'R$ 219,90', currency: 'BRL', cents: 21990, kind: 'current' },
        { id: 'p2', text: 'R$ 299,90', currency: 'BRL', cents: 29990, kind: 'original' },
      ],
      imageCandidates: [{ id: 'i1', url: 'https://m.media-amazon.com/images/I/jbl.jpg' }],
      context: { position: 1, breadcrumb: 'Eletronicos > Audio' },
    },
    {
      cardId: 'c2',
      host: 'amazon.com.br',
      titleCandidates: [{ id: 't3', text: 'Patrocinado' }],
      priceCandidates: [{ id: 'p3', text: 'R$ 99,90', currency: 'BRL', cents: 9990, kind: 'current' }],
      imageCandidates: [{ id: 'i2', url: 'https://m.media-amazon.com/images/I/banner.jpg' }],
      context: { position: 2, breadcrumb: null },
    },
  ],
}

const MODE_BADGE: Record<AiAdjMode, 'success' | 'info' | 'warning' | 'neutral'> = {
  off: 'neutral',
  shadow: 'info',
  assist: 'warning',
  on: 'success',
}

const MODE_LABEL: Record<AiAdjMode, string> = {
  off: 'Desligada',
  shadow: 'Shadow',
  assist: 'Assist',
  on: 'Ligada',
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-ink">{value}</p>
      {hint ? <p className="text-[11px] text-muted">{hint}</p> : null}
    </div>
  )
}

function StatusPanel({ status }: { status: IAiExtractorStatus }) {
  const stats = status.stats
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card className="space-y-2 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Brain className="size-4 text-primary" aria-hidden />
          Serviço
        </p>
        <div className="flex items-center gap-2">
          <Badge variant={status.health.status === 'ok' ? 'success' : 'danger'}>{status.health.status}</Badge>
          <span className="text-xs text-muted">modo interno: {status.health.mode}</span>
        </div>
        <p className="text-[11px] text-muted">
          Modo da coleta (API):{' '}
          <Badge variant={MODE_BADGE[status.apiMode]}>{MODE_LABEL[status.apiMode]}</Badge>{' '}
          <span>({status.apiModeSource === 'override' ? 'painel' : 'env'})</span>
        </p>
      </Card>

      <Card className="space-y-2 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Cpu className="size-4 text-primary" aria-hidden />
          Modelo padrão
        </p>
        <p className="truncate text-sm text-ink" title={status.ready?.modelId ?? undefined}>
          {status.ready?.modelId ?? '—'}
        </p>
        <div className="flex items-center gap-2">
          <Badge variant={status.ready?.ready ? 'success' : 'warning'}>
            {status.ready?.ready ? 'carregado' : 'não carregado'}
          </Badge>
          <span className="text-xs text-muted">{status.ready?.provider ?? 'provider desconhecido'}</span>
        </div>
      </Card>

      <Card className="space-y-2 p-4">
        <p className="text-sm font-semibold text-ink">Hoje ({stats?.day ?? '—'})</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Packs" value={String(stats?.total ?? 0)} />
          <Stat label="Chamadas ao modelo" value={String(stats?.modelCalls ?? 0)} />
        </div>
      </Card>

      <Card className="space-y-2 p-4">
        <p className="text-sm font-semibold text-ink">Decisões</p>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="LLM" value={String(stats?.llm ?? 0)} />
          <Stat label="Heur." value={String(stats?.heuristic ?? 0)} />
          <Stat label="Fallback" value={String(stats?.fallback ?? 0)} />
        </div>
        <p className="text-[11px] text-muted">
          Latência média: {stats?.avgLatencyMs ?? 0}ms · falhas de validação: {stats?.validationFailures ?? 0}
        </p>
      </Card>
    </div>
  )
}

function ModelsPanel({ models }: { models: IAiExtractorModel[] }) {
  const queryClient = useQueryClient()
  const refresh = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'ai-extractor', 'status'] })

  const load = useMutation({
    mutationFn: adminApi.loadAiModel,
    onSuccess: (_, modelId) => {
      toast.success(`Modelo ${modelId} carregado.`)
      void refresh()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
  const unload = useMutation({
    mutationFn: adminApi.unloadAiModel,
    onSuccess: (_, modelId) => {
      toast.success(`Modelo ${modelId} descarregado.`)
      void refresh()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (models.length === 0) {
    return <p className="text-sm text-muted">Nenhum modelo configurado no serviço.</p>
  }

  return (
    <ul className="divide-y divide-line">
      {models.map((model) => (
        <li key={model.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{model.id}</p>
            <p className="text-[11px] text-muted">
              {model.provider}
              {model.contextSize ? ` · contexto ${model.contextSize}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={model.ready ? 'success' : 'neutral'}>{model.ready ? 'carregado' : 'descarregado'}</Badge>
            {model.ready ? (
              <Button
                variant="outline"
                size="md"
                loading={unload.isPending && unload.variables === model.id}
                onClick={() => unload.mutate(model.id)}
              >
                Descarregar
              </Button>
            ) : (
              <Button
                variant="outline"
                size="md"
                loading={load.isPending && load.variables === model.id}
                onClick={() => load.mutate(model.id)}
              >
                Carregar
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function AdminAiLabPage() {
  const [packText, setPackText] = useState(() => JSON.stringify(SAMPLE_PACK, null, 2))
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [modeDraft, setModeDraft] = useState<AiAdjMode | null>(null)

  const status = useQuery({
    queryKey: ['admin', 'ai-extractor', 'status'],
    queryFn: () => adminApi.getAiExtractorStatus(),
    refetchInterval: 30_000,
    retry: false,
  })

  const [testResult, setTestResult] = useState<IAiExtractorConfigTestResult | null>(null)
  const config = useQuery({
    queryKey: ['admin', 'ai-extractor', 'config'],
    queryFn: () => adminApi.getAiExtractorConfig(),
    retry: false,
  })

  const saveConfig = useMutation({
    mutationFn: (input: IAiExtractorConfigInput) => adminApi.saveAiExtractorConfig(input),
    onSuccess: (saved: IAiExtractorConfig) => {
      setTestResult(null)
      toast.success(`Configuração de IA salva (v${saved.version}).`)
      void config.refetch()
      void status.refetch()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const testConfig = useMutation({
    mutationFn: () => adminApi.testAiExtractorConfig(),
    onSuccess: (result) => {
      setTestResult(result)
      if (result.ok) toast.success(result.message)
      else toast.error(result.message)
      void config.refetch()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const draftMode: AiAdjMode = modeDraft ?? status.data?.apiMode ?? 'off'

  const setMode = useMutation({
    mutationFn: (mode: AiAdjMode | 'env') => adminApi.setAiExtractorMode(mode),
    onSuccess: (data) => {
      setModeDraft(null)
      toast.success(`Modo da IA: ${MODE_LABEL[data.apiMode]} (${data.apiModeSource === 'override' ? 'painel' : 'env'}).`)
      void status.refetch()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const adjudicate = useMutation({
    mutationFn: (pack: unknown) => adminApi.adjudicateAiPack(pack),
    onSuccess: (data) => {
      setResult(data)
      toast.success('Pack adjudicado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function run(): void {
    let pack: unknown
    try {
      pack = JSON.parse(packText) as unknown
    } catch {
      toast.error('JSON inválido — corrija o pack antes de executar.')
      return
    }
    adjudicate.mutate(pack)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <FlaskConical className="size-5 text-primary" aria-hidden />
            Laboratório de IA
          </h2>
          <p className="mt-1 text-xs text-muted">
            A IA apenas escolhe candidatos existentes no pack (nunca gera título, preço ou link).
          </p>
        </div>
        <Button variant="outline" size="md" loading={status.isFetching} onClick={() => void status.refetch()}>
          <RefreshCw className="size-4" aria-hidden />
          Atualizar
        </Button>
      </div>

      {status.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : status.isError ? (
        <Card className="space-y-2 p-4">
          <p className="text-sm font-semibold text-danger">Serviço de IA indisponível</p>
          <p className="text-xs text-muted">{toApiError(status.error).message}</p>
          <p className="text-[11px] text-muted">
            Verifique se o `ai-extractor-api` está rodando e se `AI_EXTRACTOR_URL`/`AI_INTERNAL_KEY` estão corretos.
          </p>
        </Card>
      ) : (
        <StatusPanel status={status.data} />
      )}

      {config.data ? (
        <AiExtractorConfigCard
          key={config.data.version}
          config={config.data}
          saving={saveConfig.isPending}
          testing={testConfig.isPending}
          testResult={testResult}
          onSave={(input) => saveConfig.mutate(input)}
          onTest={() => testConfig.mutate()}
        />
      ) : null}

      {status.data ? (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">Rollout / kill switch</p>
              <p className="text-[11px] text-muted">
                `off` → `shadow` (só registra) → `assist` (aplica acima do limiar) → `on` (canário).
              </p>
            </div>
            <Badge variant={MODE_BADGE[status.data.apiMode]}>
              atual: {MODE_LABEL[status.data.apiMode]} ({status.data.apiModeSource === 'override' ? 'painel' : 'env'})
            </Badge>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Select
              aria-label="Modo da IA"
              value={draftMode}
              onChange={(value) => setModeDraft(value as AiAdjMode)}
              options={[
                { value: 'off', label: 'Desligada (off)' },
                { value: 'shadow', label: 'Shadow (registra sem aplicar)' },
                { value: 'assist', label: 'Assist (aplica acima do limiar)' },
                { value: 'on', label: 'Ligada (on / canário)' },
              ]}
            />
            <Button
              className="shrink-0"
              disabled={draftMode === status.data.apiMode}
              loading={setMode.isPending}
              onClick={() => setMode.mutate(draftMode)}
            >
              Aplicar
            </Button>
            <Button
              className="shrink-0"
              variant="outline"
              disabled={status.data.apiModeSource === 'env'}
              loading={setMode.isPending}
              onClick={() => setMode.mutate('env')}
            >
              Voltar ao env
            </Button>
          </div>
          {status.data.health.mode !== status.data.apiMode ? (
            <p className="flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
              <ShieldAlert className="mt-px size-3.5 shrink-0" aria-hidden />
              Divergência: serviço em <b>{status.data.health.mode}</b> e API em <b>{status.data.apiMode}</b>. Alinhe os
              dois antes de promover o rollout.
            </p>
          ) : null}
          <p className="text-[11px] text-muted">
            Gate shadow: 200 packs, 99% válidos e cobertura shadow 99% — rode `npm run rollout:report` no serviço.
          </p>
        </Card>
      ) : null}

      <Card className="space-y-3 p-4">
        <p className="text-sm font-semibold text-ink">Modelos</p>
        {status.isPending ? (
          <Skeleton className="h-16" />
        ) : status.data ? (
          <ModelsPanel models={status.data.models} />
        ) : (
          <p className="text-sm text-muted">—</p>
        )}
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">Pack de teste</p>
          <div className="flex gap-2">
            <Button variant="ghost" size="md" onClick={() => setPackText(JSON.stringify(SAMPLE_PACK, null, 2))}>
              Restaurar exemplo
            </Button>
            <Button loading={adjudicate.isPending} onClick={run}>
              <Play className="size-4" aria-hidden />
              Executar adjudicação
            </Button>
          </div>
        </div>
        <textarea
          value={packText}
          onChange={(event) => setPackText(event.target.value)}
          spellCheck={false}
          aria-label="Pack de adjudicação em JSON"
          className="h-72 w-full resize-y rounded-lg border border-line-strong bg-surface p-3 font-mono text-xs text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </Card>

      {result ? (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">Resultado</p>
            <Badge variant="info">modo: {String(result['mode'] ?? '—')}</Badge>
            <Badge variant="neutral">{String(result['latencyMs'] ?? '—')}ms</Badge>
            {result['fallbackReason'] ? (
              <Badge variant="danger">fallback: {String(result['fallbackReason'])}</Badge>
            ) : null}
            <span className="text-[11px] text-muted">
              modelo: {String(result['modelId'] ?? '—')} · versão: {String(result['modelVersion'] ?? '—')}
            </span>
          </div>
          <pre className="max-h-[28rem] overflow-auto rounded-lg bg-canvas p-3 text-[11px] text-ink">
            {JSON.stringify(result, null, 2)}
          </pre>
        </Card>
      ) : null}
    </div>
  )
}
