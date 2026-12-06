// ============================================================================
// Vupia — service worker da extensão de captura do Mercado Livre.
// Guarda o token da plataforma (nunca a senha do ML) e envia o produto para
// POST /products. Renova o access token pelo refresh quando expira.
// ============================================================================

const DEFAULT_API = 'https://api-scrapping.vupia.com.br/api/v1'

async function readConfig() {
  return chrome.storage.local.get(['apiBaseUrl', 'accessToken', 'refreshToken', 'email'])
}

function normalizeBase(value) {
  return String(value || DEFAULT_API).trim().replace(/\/+$/, '')
}

async function requestJson(url, options) {
  const response = await fetch(url, options)
  const raw = await response.text()
  let body = null
  try {
    body = JSON.parse(raw)
  } catch {
    body = null
  }
  return { status: response.status, body }
}

async function login(message) {
  const base = normalizeBase(message.apiBaseUrl)
  const { status, body } = await requestJson(`${base}/user/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: message.email, password: message.password }),
  })
  if (status !== 200 || !body?.data?.accessToken) {
    return {
      ok: false,
      error: body?.message || `Falha no login (HTTP ${status}).`,
    }
  }
  const user = body.data.user || {}
  await chrome.storage.local.set({
    apiBaseUrl: base,
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
    email: user.email || message.email,
  })
  return { ok: true, email: user.email || message.email }
}

async function refresh(base, refreshToken) {
  const { status, body } = await requestJson(`${base}/user/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  if (status !== 200 || !body?.data?.accessToken) return null
  await chrome.storage.local.set({
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
  })
  return body.data.accessToken
}

async function capture(payload) {
  const state = await readConfig()
  const base = normalizeBase(state.apiBaseUrl)
  if (!state.accessToken) {
    return { ok: false, code: 'AUTH', error: 'Faça login na extensão.' }
  }

  const send = (token) =>
    requestJson(`${base}/products`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })

  let result = await send(state.accessToken)
  if (result.status === 401 && state.refreshToken) {
    const token = await refresh(base, state.refreshToken)
    if (token) result = await send(token)
  }

  if (result.status === 200 || result.status === 201) {
    const product = result.body?.data
    return { ok: true, productId: product?.productId ?? null }
  }
  if (result.status === 401) {
    return { ok: false, code: 'AUTH', error: 'Sessão expirada. Faça login de novo.' }
  }
  return {
    ok: false,
    error: result.body?.message || `Falha ao enviar (HTTP ${result.status}).`,
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'vupia:capture') {
    capture(message.payload)
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }))
    return true
  }
  if (message?.type === 'vupia:login') {
    login(message)
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }))
    return true
  }
  if (message?.type === 'vupia:logout') {
    chrome.storage.local
      .clear()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }))
    return true
  }
  return false
})
