// Contratos de resposta da API (espelham API/src/helpers/apiResponse.ts)

export interface ApiSuccess<T> {
  success: true
  data: T
  message?: string
}

export interface ApiFailure {
  success: false
  message: string
  code?: string
  errors?: unknown
  // Presente no 403 PAYMENT_REQUIRED: indica se o e-mail de ativação foi enviado
  emailSent?: boolean
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

/** Erro normalizado pelo apiClient (toApiError) */
export interface NormalizedApiError {
  message: string
  status: number
  code: string
  /** Corpo estruturado de `errors` da API (ex.: grupos que estouraram a cota). */
  errors?: unknown
  emailSent?: boolean
}
