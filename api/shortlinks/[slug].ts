// ============================================================================
// Edge Function (Vercel) — roteador do encurtador.
// `/s/:slug` -> rewrite para cá -> proxia para a API (SHORTLINK_API_URL).
// PROXY TRANSPARENTE: repassa TODOS os status da API (30x redirect, 2xx HTML
// do interstício, 400/404/410). O `Location`/HTML vêm da API — não reescrevemos.
// ============================================================================

export const config = { runtime: 'edge' }

const SLUG_RE = /^[0-9A-Za-z]{7}$/

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const segments = url.pathname.split('/').filter(Boolean)
  const slug = segments[segments.length - 1] ?? ''

  if (!SLUG_RE.test(slug)) {
    return new Response('Link não encontrado', { status: 404 })
  }

  // Repassa IP real + cliente para a API (dedupe de clique único e analytics).
  // O XFF na Vercel é sobrescrito pela plataforma (não forjável pelo cliente).
  const forward = new Headers()
  const xff = req.headers.get('x-forwarded-for')
  if (xff) forward.set('x-forwarded-for', xff)
  const realIp = req.headers.get('x-real-ip')
  if (realIp) forward.set('x-real-ip', realIp)
  const ua = req.headers.get('user-agent')
  if (ua) forward.set('user-agent', ua)
  const referer = req.headers.get('referer')
  if (referer) forward.set('referer', referer)

  const apiBase = (process.env.SHORTLINK_API_URL || 'https://api.vupia.com.br').replace(/\/+$/, '')
  let apiRes: Response
  try {
    apiRes = await fetch(`${apiBase}/api/v1/shortlinks/${slug}`, {
      method: 'GET',
      redirect: 'manual',
      headers: forward,
    })
  } catch {
    return new Response('Serviço indisponível', { status: 502 })
  }

  // Repassa headers relevantes (Location, CSP, cache, robots) da API
  const passthrough = new Headers()
  for (const key of ['location', 'cache-control', 'pragma', 'x-robots-tag', 'referrer-policy', 'content-security-policy', 'content-type']) {
    const value = apiRes.headers.get(key)
    if (value) passthrough.set(key, value)
  }

  const body = apiRes.status >= 300 && apiRes.status < 400 ? null : await apiRes.arrayBuffer()
  return new Response(body, { status: apiRes.status, headers: passthrough })
}
