// Sanitiza URLs vindas de dados externos (API/marketplaces) antes de usá-las
// em href/src. Aceita apenas http/https — bloqueia javascript:, data:, blob: etc.

export function safeExternalUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  try {
    const parsed = new URL(url, window.location.origin)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}

// Igual a safeExternalUrl, mas permite imagens inline (data:image/*),
// usadas por exemplo no QR Code do WhatsApp.
export function safeImageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  if (url.startsWith('data:image/')) return url
  return safeExternalUrl(url)
}
