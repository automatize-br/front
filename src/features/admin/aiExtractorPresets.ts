import type { IAiExtractorConfig } from '../../types/admin.ts'

// Presets de providers OpenAI-compatible. O usuário escolhe e o formulário
// preenche base URL/modelo; a API key continua sendo digitada no campo seguro.
export interface AiExtractorPreset {
  id: string
  label: string
  provider: IAiExtractorConfig['provider']
  baseUrl: string
  model: string
  note: string
}

export const AI_EXTRACTOR_PRESETS: AiExtractorPreset[] = [
  {
    id: 'opencode-go',
    label: 'OpenCode Go',
    provider: 'openai-compatible',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    model: 'deepseek-v4.1-flash',
    note: 'Requer assinatura OpenCode Go. A chave começa com oc_sk_. Model id é o slug (ex.: deepseek-v4.1-flash).',
  },
  {
    id: 'opencode-console',
    label: 'OpenCode Console',
    provider: 'openai-compatible',
    baseUrl: 'https://opencode.ai/inference/openai/v1',
    model: 'kimi-k3',
    note: 'API key do Console começa com oc_sk_ (modelos pagos). Use o model id, não o nome exibido (ex.: kimi-k3).',
  },
  {
    id: '9router',
    label: '9router local',
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:20128/v1',
    model: 'dev',
    note: 'Router local OpenAI-compatible. Use o model id configurado no 9router (o projeto usa "dev").',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    provider: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/auto',
    note: 'Use uma OPENROUTER_API_KEY; modelos aceitam o formato vendor/model.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    provider: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    note: 'Requer OPENAI_API_KEY.',
  },
  {
    id: 'groq',
    label: 'Groq',
    provider: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.1-8b-instant',
    note: 'Requer GROQ_API_KEY.',
  },
  {
    id: 'ollama',
    label: 'Ollama local',
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.1:8b',
    note: 'Sem API key por padrão; o modelo precisa estar baixado no Ollama.',
  },
  {
    id: 'llamacpp',
    label: 'llama.cpp local',
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:8080/v1',
    model: 'qwen2.5-0.5b-instruct',
    note: 'Sem API key por padrão; use o nome do modelo servido pelo llama-server.',
  },
  {
    id: 'vllm',
    label: 'vLLM local',
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:8000/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    note: 'Sem API key por padrão; use o model id registrado no vLLM.',
  },
  {
    id: 'fake',
    label: 'Fake (teste sem modelo)',
    provider: 'fake',
    baseUrl: '',
    model: 'fake',
    note: 'Não chama modelo real; útil para validar o encanamento.',
  },
]
