/// <reference types="vite/client" />

// Variáveis de ambiente do Vite tipadas (import.meta.env)
interface ImportMetaEnv {
  /** URL base da API — vazio = proxy do Vite (/api → localhost:2222) */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
