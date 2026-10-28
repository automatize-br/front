import { useState } from 'react'
import { KeyRound, Save, Wifi } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import type {
  AiAdjMode,
  IAiExtractorConfig,
  IAiExtractorConfigInput,
  IAiExtractorConfigTestResult,
} from '../../../types/admin.ts'
import { AI_EXTRACTOR_PRESETS } from '../aiExtractorPresets.ts'

interface Props {
  config: IAiExtractorConfig
  saving: boolean
  testing: boolean
  testResult: IAiExtractorConfigTestResult | null
  onSave: (input: IAiExtractorConfigInput) => void
  onTest: () => void
}

interface FormState {
  enabled: boolean
  mode: AiAdjMode
  provider: IAiExtractorConfig['provider']
  baseUrl: string
  model: string
  apiKey: string
  clearApiKey: boolean
  temperature: string
  maxTokens: string
  timeoutMs: string
  structuredOutput: IAiExtractorConfig['structuredOutput']
}

function fromConfig(config: IAiExtractorConfig): FormState {
  return {
    enabled: config.enabled,
    mode: config.mode,
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    apiKey: '',
    clearApiKey: false,
    temperature: String(config.temperature),
    maxTokens: String(config.maxTokens),
    timeoutMs: String(config.timeoutMs),
    structuredOutput: config.structuredOutput,
  }
}

export default function AiExtractorConfigCard({ config, saving, testing, testResult, onSave, onTest }: Props) {
  const [form, setForm] = useState<FormState>(() => fromConfig(config))
  const [presetId, setPresetId] = useState<string>(() => {
    const match = AI_EXTRACTOR_PRESETS.find(
      (preset) => preset.baseUrl === config.baseUrl && preset.model === config.model,
    )
    return match?.id ?? 'custom'
  })
  const patch = (value: Partial<FormState>): void => setForm((current) => ({ ...current, ...value }))

  function applyPreset(id: string): void {
    setPresetId(id)
    const preset = AI_EXTRACTOR_PRESETS.find((item) => item.id === id)
    if (!preset) return
    patch({
      provider: preset.provider,
      baseUrl: preset.baseUrl,
      model: preset.model,
      ...(preset.provider === 'fake' ? { apiKey: '', clearApiKey: true } : {}),
    })
  }

  const selectedPreset = AI_EXTRACTOR_PRESETS.find((preset) => preset.id === presetId)

  function submit(): void {
    onSave({
      enabled: form.enabled,
      mode: form.mode,
      provider: form.provider,
      baseUrl: form.baseUrl.trim(),
      model: form.model.trim(),
      temperature: Number(form.temperature),
      maxTokens: Number(form.maxTokens),
      timeoutMs: Number(form.timeoutMs),
      structuredOutput: form.structuredOutput,
      ...(form.clearApiKey
        ? { clearApiKey: true }
        : form.apiKey.trim() !== ''
          ? { apiKey: form.apiKey.trim() }
          : {}),
    })
    setForm((current) => ({ ...current, apiKey: '', clearApiKey: false }))
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <KeyRound className="size-4 text-primary" aria-hidden />
            Modelo de validação dos cards
          </p>
          <p className="text-[11px] text-muted">
            Configuração global usada pelo `ai-extractor-api` (aplica no próximo heartbeat, sem reiniciar).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={config.enabled ? 'success' : 'neutral'}>
            {config.enabled ? 'IA habilitada' : 'IA desligada'}
          </Badge>
          <Badge variant="neutral">v{config.version}</Badge>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Select
          aria-label="Preset de provider"
          label="Preset de provider"
          value={presetId}
          onChange={applyPreset}
          options={[
            { value: 'custom', label: 'Personalizado' },
            ...AI_EXTRACTOR_PRESETS.map((preset) => ({ value: preset.id, label: preset.label })),
          ]}
        />
        <div className="flex items-end pb-2 text-[11px] text-muted">
          {selectedPreset?.note ?? 'Preencha manualmente a base URL e o modelo.'}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Select
          aria-label="Modo da configuração de IA"
          label="Modo"
          value={form.mode}
          onChange={(value) => patch({ mode: value as AiAdjMode })}
          options={[
            { value: 'off', label: 'off' },
            { value: 'shadow', label: 'shadow' },
            { value: 'assist', label: 'assist' },
            { value: 'on', label: 'on' },
          ]}
        />
        <Select
          aria-label="Provider de IA"
          label="Provider"
          value={form.provider}
          onChange={(value) => patch({ provider: value as FormState['provider'] })}
          options={[
            { value: 'openai-compatible', label: 'OpenAI-compatible' },
            { value: 'fake', label: 'fake (teste)' },
          ]}
        />
        <InputField
          label="Modelo físico"
          value={form.model}
          placeholder="qwen2.5-0.5b-instruct"
          onChange={(event) => patch({ model: event.target.value })}
        />
        <InputField
          label="Timeout (ms)"
          type="number"
          value={form.timeoutMs}
          onChange={(event) => patch({ timeoutMs: event.target.value })}
        />
      </div>

      <InputField
        label="Base URL (OpenAI-compatible, normalmente /v1)"
        value={form.baseUrl}
        placeholder="http://127.0.0.1:8080/v1"
        onChange={(event) => patch({ baseUrl: event.target.value })}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InputField
          label="API key"
          type="password"
          value={form.apiKey}
          placeholder={config.hasApiKey ? `manter (${config.apiKeyHint ?? '****'})` : 'opcional em llama.cpp/Ollama'}
          onChange={(event) => patch({ apiKey: event.target.value, clearApiKey: false })}
        />
        <InputField
          label="Temperatura"
          type="number"
          step="0.1"
          value={form.temperature}
          onChange={(event) => patch({ temperature: event.target.value })}
        />
        <InputField
          label="Max tokens"
          type="number"
          value={form.maxTokens}
          onChange={(event) => patch({ maxTokens: event.target.value })}
        />
        <Select
          aria-label="Structured output"
          label="Structured output"
          value={form.structuredOutput}
          onChange={(value) => patch({ structuredOutput: value as FormState['structuredOutput'] })}
          options={[
            { value: 'json_schema', label: 'json_schema' },
            { value: 'json_object', label: 'json_object' },
            { value: 'none', label: 'none' },
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => patch({ enabled: event.target.checked })}
          />
          Habilitar IA no serviço
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.clearApiKey}
            onChange={(event) => patch({ clearApiKey: event.target.checked })}
          />
          Remover a API key salva
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button loading={saving} onClick={submit}>
          <Save className="size-4" aria-hidden />
          Salvar configuração
        </Button>
        <Button variant="outline" loading={testing} onClick={onTest}>
          <Wifi className="size-4" aria-hidden />
          Testar modelo
        </Button>
        {config.lastTestAt ? (
          <span className="text-[11px] text-muted">
            último teste: {new Date(config.lastTestAt).toLocaleString('pt-BR')} —{' '}
            <b className={config.lastTestOk ? 'text-success' : 'text-danger'}>
              {config.lastTestOk ? 'ok' : 'falhou'}
            </b>
            {config.lastTestMessage ? ` (${config.lastTestMessage})` : ''}
          </span>
        ) : null}
      </div>

      {testResult ? (
        <div
          role="status"
          className={`rounded-lg px-3 py-2 text-xs ${testResult.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}
        >
          {testResult.message}
          {testResult.results.length > 1 ? (
            <ul className="mt-1 list-disc pl-4">
              {testResult.results.map((result) => (
                <li key={result.target}>
                  {result.target}: {result.ok ? 'ok' : result.message} ({result.latencyMs}ms)
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}
