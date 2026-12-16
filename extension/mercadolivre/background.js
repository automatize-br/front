// ============================================================================
// Vupia — service worker da extensão do Mercado Livre.
//
// 1) Login na conta Vupia (token no chrome.storage.local; senha não é salva).
// 2) Captura MANUAL: botão "Enviar para Vupia" na página do produto.
// 3) Coleta AUTOMÁTICA: alarme a cada 15 min busca um LOTE de ofertas na API,
//    abre a listagem em aba oculta, extrai preço e envia. Para no primeiro
//    desafio do ML.
//
// NUNCA usa senha/cookies do Mercado Livre: apenas a sessão já existente no
// navegador para ler a página que o próprio usuário abriria.
//
// IMPORTANTE — LOGIN DA EXTENSÃO ≠ LOGIN DO APP:
// esta sessão vive APENAS no chrome.storage.local/session da extensão e é
// criada pelo popup dela. O login de app.vupia.com.br usa o storage/cookies
// daquele site e NÃO autentica a extensão (e vice-versa).
// ============================================================================

const DEFAULT_API = 'https://api-scrapping.vupia.com.br/api/v1'
const COLLECT_ALARM = 'vupia:ml-collect'
const COLLECT_INTERVAL_MINUTES = 15
const CHALLENGE_PAUSE_MS = 60 * 60 * 1000
// BACKUP da sessão: além do chrome.storage.local (primário), uma cópia no
// chrome.storage.session (sobrevive a reinícios do service worker) e no
// localStorage do popup (sobrevive a limpeza do storage da extensão).
const SESSION_BACKUP_KEY = 'vupiaSessionBackup'
const SESSION_MIRROR_KEY = 'vupiaSessionMirror'

async function readConfig() {
  await restoreSessionIfNeeded()
  return chrome.storage.local.get([
    'apiBaseUrl',
    'accessToken',
    'refreshToken',
    'email',
    'collectorEnabled',
    'collectorPausedUntil',
    'lastCollect',
  ])
}

// A API é FIXA: o popup não expõe mais o endereço. Instalações antigas podem
// ter `apiBaseUrl` apontando para o host legado (api.vupia.com.br), que foi
// desligado — por isso o valor salvo é IGNORADO (migrado no onInstalled/onStartup).
function normalizeBase() {
  return DEFAULT_API
}

async function migrateStoredApiBase() {
  const { apiBaseUrl } = await chrome.storage.local.get(['apiBaseUrl'])
  if (apiBaseUrl !== DEFAULT_API) {
    await chrome.storage.local.set({ apiBaseUrl: DEFAULT_API })
  }
}

function sessionSnapshot(state) {
  return {
    apiBaseUrl: DEFAULT_API,
    accessToken: String(state.accessToken || ''),
    refreshToken: String(state.refreshToken || ''),
    email: state.email || null,
    sessionSource: 'extension',
    collectorEnabled: state.collectorEnabled !== false,
    collectorPausedUntil: Number(state.collectorPausedUntil) || 0,
    savedAt: Date.now(),
  }
}

/** Grava a cópia da sessão no storage.local (backup) e no storage.session. */
async function writeSessionBackup(extra = {}) {
  const state = await chrome.storage.local.get([
    'accessToken',
    'refreshToken',
    'email',
    'collectorEnabled',
    'collectorPausedUntil',
  ])
  const snapshot = { ...sessionSnapshot(state), ...extra }
  if (!snapshot.accessToken && !snapshot.refreshToken) return
  await chrome.storage.local.set({ [SESSION_BACKUP_KEY]: snapshot })
  if (chrome.storage.session) {
    await chrome.storage.session.set({ [SESSION_MIRROR_KEY]: snapshot }).catch(() => undefined)
  }
}

/**
 * Restaura a sessão se o storage primário estiver vazio/parcial:
 *   chrome.storage.local → backup no storage.local → espelho no storage.session.
 * Nunca restaura depois de um LOGOUT explícito (o logout apaga as cópias).
 */
async function clearSessionBackup() {
  await chrome.storage.local.remove(SESSION_BACKUP_KEY).catch(() => undefined)
  if (chrome.storage.session) {
    await chrome.storage.session.remove(SESSION_MIRROR_KEY).catch(() => undefined)
  }
}

/**
 * Sessão recusada pelo servidor: invalida as cópias para NÃO restaurar token
 * morto. `expectedEpoch` + janela de graça evitam que uma requisição ANTIGA
 * (alarme/captura em voo) derrube um login recém-feito.
 */
async function markSessionInvalid(expectedEpoch) {
  if (expectedEpoch !== sessionEpoch) return false
  if (Date.now() - sessionStartedAt < LOGIN_GRACE_MS) return false
  sessionEpoch += 1
  await clearSessionBackup()
  await chrome.storage.local.set({
    accessToken: '',
    refreshToken: '',
    sessionMustLogin: true,
  })
  return true
}

async function restoreSessionIfNeeded() {
  const primary = await chrome.storage.local.get([
    'accessToken',
    'refreshToken',
    'email',
    'collectorEnabled',
    'collectorPausedUntil',
    'sessionMustLogin',
  ])
  if (primary.sessionMustLogin === true) return false
  if (primary.accessToken && primary.refreshToken) return false

  let backup = (await chrome.storage.local.get([SESSION_BACKUP_KEY]))[SESSION_BACKUP_KEY] || null
  if (!backup?.refreshToken && chrome.storage.session) {
    backup = (await chrome.storage.session.get([SESSION_MIRROR_KEY]))[SESSION_MIRROR_KEY] || null
  }
  if (!backup?.refreshToken) return false

  await chrome.storage.local.set({
    apiBaseUrl: DEFAULT_API,
    accessToken: primary.accessToken || backup.accessToken || '',
    refreshToken: backup.refreshToken,
    email: primary.email || backup.email || null,
    collectorEnabled:
      primary.collectorEnabled !== undefined ? primary.collectorEnabled : backup.collectorEnabled !== false,
    collectorPausedUntil:
      primary.collectorPausedUntil !== undefined
        ? primary.collectorPausedUntil
        : Number(backup.collectorPausedUntil) || 0,
  })
  return true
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

/**
 * Confirma no servidor se o token ATUAL do storage ainda vale.
 * Retorna `true` (vale), `false` (recusado) ou `null` (não deu para saber:
 * rede/5xx — NÃO desloga nesse caso).
 */
async function verifyCurrentSession() {
  const state = await chrome.storage.local.get(['accessToken'])
  const token = String(state.accessToken || '')
  if (!token) return false
  try {
    const { status } = await requestJson(`${normalizeBase()}/user/me`, {
      headers: { authorization: `Bearer ${token}` },
    })
    if (status === 200) return true
    if (status === 401 || status === 403) return false
    return null
  } catch {
    return null
  }
}

async function login(message) {
  const base = normalizeBase()
  const { status, body } = await requestJson(`${base}/user/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: message.email, password: message.password }),
  })
  if (status !== 200 || !body?.data?.accessToken) {
    return { ok: false, error: body?.message || `Falha no login (HTTP ${status}).` }
  }
  const user = body.data.user || {}
  sessionEpoch += 1
  sessionStartedAt = Date.now()
  await chrome.storage.local.remove('sessionMustLogin').catch(() => undefined)
  await chrome.storage.local.set({
    apiBaseUrl: base,
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
    email: user.email || message.email,
    sessionSource: 'extension',
    collectorEnabled: true,
    collectorPausedUntil: 0,
  })
  await writeSessionBackup()
  const persisted = await chrome.storage.local.get(['accessToken', 'refreshToken'])
  if (!persisted.accessToken || !persisted.refreshToken) {
    return { ok: false, error: 'Não foi possível salvar a sessão neste navegador. Verifique se a extensão pode usar o armazenamento local.' }
  }
  void ensureCollectorAlarm()
  void collectOnce().catch(() => undefined)
  return { ok: true, email: user.email || message.email }
}

let refreshInFlight = null
// Invalida refreshes em voo quando o usuário LOGA ou SAI (evita o refresh
// antigo regravar a sessão depois do logout).
let sessionEpoch = 0
// Janela após o login em que uma falha de token NÃO desloga (a sessão acabou
// de ser criada; uma resposta atrasada da sessão antiga não pode vencê-la).
let sessionStartedAt = 0
const LOGIN_GRACE_MS = 15_000

/**
 * Renova a sessão. Retorna `{ token, rejected }`:
 *   • token    → acesso novo (gravado no storage)
 *   • rejected → 400/401 do servidor: refresh token inválido/reusado (definitivo)
 *   • nenhum   → falha transitória (rede/5xx): NÃO desloga, tenta no próximo ciclo
 *
 * SINGLE-FLIGHT: o alarme, o popup e a captura podem bater 401 ao mesmo tempo.
 * Dois refreshes concorrentes com o MESMO refresh token fazem o backend
 * detectar "reuso" e revogar TODAS as sessões — era a causa do deslogue.
 */
async function refreshSession(base) {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    const latest = await chrome.storage.local.get(['refreshToken'])
    const refreshToken = String(latest.refreshToken || '')
    if (!refreshToken) return { token: null, rejected: false }
    const epoch = sessionEpoch
    try {
      const { status, body } = await requestJson(`${base}/user/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (status === 400 || status === 401) return { token: null, rejected: true }
      if (status !== 200 || !body?.data?.accessToken) return { token: null, rejected: false }
      if (epoch !== sessionEpoch) return { token: null, rejected: false }
      await chrome.storage.local.set({
        accessToken: body.data.accessToken,
        refreshToken: body.data.refreshToken,
      })
      await writeSessionBackup()
      return { token: body.data.accessToken, rejected: false }
    } catch {
      return { token: null, rejected: false }
    }
  })().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

/** GET/POST autenticado com refresh único no 401. */
async function apiRequest(path, options = {}) {
  const state = await readConfig()
  const base = normalizeBase()
  let accessToken = String(state.accessToken || '')
  if (!accessToken && state.refreshToken) {
    const refreshed = await refreshSession(base)
    if (refreshed.token) accessToken = refreshed.token
    else return { status: 401, body: null, auth: false, refreshRejected: refreshed.rejected }
  }
  if (!accessToken) return { status: 401, body: null, auth: false }
  const send = (token) =>
    requestJson(`${base}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        authorization: `Bearer ${token}`,
      },
    })
  let result = await send(accessToken)
  let refreshRejected = false
  if (result.status === 401) {
    // Outra requisição pode ter renovado enquanto esta estava em voo: usa o
    // token MAIS NOVO do storage em vez de disparar outro refresh.
    const latest = await chrome.storage.local.get(['accessToken'])
    const freshToken = String(latest.accessToken || '')
    if (freshToken && freshToken !== accessToken) {
      result = await send(freshToken)
    }
    if (result.status === 401) {
      const refreshed = await refreshSession(base)
      if (refreshed.token) result = await send(refreshed.token)
      else refreshRejected = refreshed.rejected
    }
  }
  return { ...result, auth: result.status !== 401, refreshRejected }
}

async function capture(payload) {
  const epochAtStart = sessionEpoch
  const result = await apiRequest('/products', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // Envio manual da extensão salva como oferta FAVORITA ("Minhas ofertas").
    // Antes ia sem `favorite` e o produto só aparecia em Produtos/Explorar,
    // embora a extensão dissesse que tinha sido enviado.
    body: JSON.stringify({ ...(payload || {}), favorite: true }),
  })
  if (result.status === 200 || result.status === 201) {
    const product = result.body?.data
    return { ok: true, productId: product?.productId ?? null }
  }
  if (result.status === 401) {
    if (result.refreshRejected) {
      // Antes de deslogar, confirma o token ATUAL: uma resposta atrasada da
      // sessão antiga não pode invalidar um login recém-feito.
      if ((await verifyCurrentSession()) !== false) {
        return { ok: false, code: 'AUTH_TRANSIENT', error: 'Sessão renovada. Tente de novo em instantes.' }
      }
      const invalidated = await markSessionInvalid(epochAtStart)
      if (!invalidated) {
        return { ok: false, code: 'AUTH_TRANSIENT', error: 'Sessão sendo validada. Tente de novo em instantes.' }
      }
    }
    return { ok: false, code: 'AUTH', error: 'Sessão expirada. Faça login de novo.' }
  }
  return {
    ok: false,
    error: result.body?.message || `Falha ao enviar (HTTP ${result.status}).`,
  }
}

// ── Coleta automática ───────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function ensureCollectorAlarm() {
  const existing = await chrome.alarms.get(COLLECT_ALARM)
  if (!existing) {
    chrome.alarms.create(COLLECT_ALARM, { periodInMinutes: COLLECT_INTERVAL_MINUTES })
  }
}

async function waitForComplete(tabId, timeoutMs) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const tab = await chrome.tabs.get(tabId)
      if (tab.status === 'complete') return true
    } catch {
      return false
    }
    await sleep(400)
  }
  return false
}

/** Compara permalinks sem query/hash (a listagem adiciona tracking). */
function normalizeUrl(url) {
  try {
    const parsed = new URL(url)
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return String(url)
  }
}

/**
 * Título com cara de livro/revista/dicionário. Fora do nicho Livros a
 * listagem do ML pode devolver livros (ex.: busca "games" → "The Hunger
 * Games"); a extensão descarta esses itens antes de capturar. O domínio
 * oficial (`MLB-BOOKS`) já é filtrado na API; isto protege o fallback de
 * listagem e candidatos antigos.
 */
function isLikelyBookTitle(title) {
  const normalized = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  return /(livro|livros|revista|revistas|gibi|gibis|dicionario|dicionarios|apostila|apostilas|enciclopedia|enciclopedias)\b/.test(
    normalized,
  )
}

function allowsBookTitles(item) {
  return item?.selectionId === 'livros'
}

async function extractListFrom(tabId) {
  let last = null
  // A listagem do ML renderiza os cards via JS DEPOIS do `status=complete`.
  // Responder `offers: []` cedo demais virava NO_OFFERS falso e queimava a
  // rodada. Insiste enquanto não houver card (ou desafio), até ~10s.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { type: 'vupia:extract-list' })
      if (response) {
        last = response
        const offers = Array.isArray(response.offers) ? response.offers : []
        if (response.challenge || offers.length > 0) return response
      }
    } catch {
      // content script ainda não pronto
    }
    await sleep(1200)
  }
  return last
}

/** Extrai UM produto (PDP/catálogo) da aba aberta; insiste enquanto o ML renderiza. */
async function extractProductFrom(tabId) {
  let last = null
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { type: 'vupia:extract' })
      if (response) {
        last = response
        if (response.challenge || response.ok) return response
      }
    } catch {
      // content script ainda não pronto
    }
    await sleep(900)
  }
  return last
}

/**
 * Coleta pelos CANDIDATOS DA API OFICIAL: abre cada produto do catálogo,
 * valida que ele realmente tem oferta/preço (produto indisponível é pulado) e
 * guarda o preço lido da página. Evita depender de listagem por tag.
 */
async function collectProductCandidates(item, skip, maxOffers) {
  const candidates = (Array.isArray(item.candidates) ? item.candidates : [])
    .filter(
      (candidate) =>
        candidate &&
        typeof candidate.permalink === 'string' &&
        (allowsBookTitles(item) || !isLikelyBookTitle(candidate.title)),
    )
    .slice(0, 30)
  const outcome = { offers: [], challenge: false, checked: 0, probe: null }
  if (candidates.length === 0) return outcome
  let tabId = null
  try {
    const tab = await chrome.tabs.create({ url: 'about:blank', active: false })
    tabId = tab.id
    for (const candidate of candidates) {
      if (outcome.offers.length >= maxOffers) break
      if (skip.has(normalizeUrl(candidate.permalink))) continue
      outcome.checked += 1
      const startedProduct = Date.now()
      outcome.probe = { mode: 'products', url: candidate.permalink, checked: outcome.checked, cards: null }
      try {
        await chrome.tabs.update(tabId, { url: candidate.permalink })
        const complete = await waitForComplete(tabId, 25_000)
        if (!complete) continue
        await sleep(1_500)
        const product = await extractProductFrom(tabId)
        if (!product) continue
        if (product.challenge) {
          outcome.challenge = true
          break
        }
        const payload = product.payload
        if (!product.ok || !payload?.currentPrice || !payload?.originalUrl) continue
        const permalink = String(payload.originalUrl).split('#')[0].split('?')[0]
        if (!permalink || skip.has(normalizeUrl(permalink))) continue
        // Nunca aceita host/link de rastreio ou publicidade como produto.
        if (/click1\.mercadolivre|publicidade\.mercadolivre|\/mclics\/|\/sec\/|\/social\/|meli\.la/i.test(permalink)) continue
        if (!/MLB-?\d+|MLBU\d+|\/p\/MLB|\/up\/MLBU/i.test(permalink)) continue
        const offerTitle = payload.title || candidate.title || ''
        if (!allowsBookTitles(item) && isLikelyBookTitle(offerTitle)) continue
        outcome.offers.push({
          title: offerTitle,
          price: payload.currentPrice,
          permalink,
          image: payload.images?.[0] ?? candidate.image ?? null,
          productId: candidate.productId || payload.externalProductId || null,
        })
        outcome.probe.url = payload.originalUrl
        outcome.probe.ok = true
        outcome.probe.ms = Date.now() - startedProduct
      } catch {
        // Um produto indisponível/timeout não derruba o lote inteiro.
      }
      await sleep(900)
    }
  } finally {
    if (tabId !== null) await chrome.tabs.remove(tabId).catch(() => undefined)
  }
  return outcome
}

/** Fallback: lote de ofertas lido de UMA listagem pública do ML. */
async function collectListingOffers(item, skip, maxOffers) {
  const outcome = { offers: [], challenge: false, checked: 0, probe: null }
  let tabId = null
  try {
    const tab = await chrome.tabs.create({ url: item.searchUrl, active: false })
    tabId = tab.id
    const complete = await waitForComplete(tabId, 25_000)
    if (!complete) throw new Error('timeout ao carregar a listagem')
    await sleep(2_500)
    const list = await extractListFrom(tabId)
    if (!list) throw new Error('content script não respondeu na listagem')
    outcome.probe = {
      mode: 'listing',
      url: list.url || item.searchUrl,
      cards: list.cards ?? null,
    }
    if (list.challenge) {
      outcome.challenge = true
      return outcome
    }
    // LOTE por listagem: a página de busca não tem "produto principal", então
    // pegamos várias ofertas novas de uma vez. O teto real é o saldo diário
    // do plano (`maxOffers`), com limite de segurança de 10 por rodada.
    outcome.offers = (Array.isArray(list.offers) ? list.offers : [])
      .filter(
        (offer) =>
          offer?.permalink &&
          !skip.has(normalizeUrl(offer.permalink)) &&
          (allowsBookTitles(item) || !isLikelyBookTitle(offer.title)),
      )
      .slice(0, maxOffers)
    return outcome
  } finally {
    if (tabId !== null) await chrome.tabs.remove(tabId).catch(() => undefined)
  }
}

async function pauseCollector(reason, ms = CHALLENGE_PAUSE_MS) {
  await chrome.storage.local.set({
    collectorPausedUntil: Date.now() + ms,
    lastCollect: { at: Date.now(), reason, captured: 0, failed: 0, paused: true },
  })
}

async function collectOnce() {
  const epochAtStart = sessionEpoch
  const state = await readConfig()
  // Só exige login quando NÃO há nem access nem refresh token. Com refresh
  // token, o apiRequest renova sozinho (inclusive após restaurar o backup).
  if (!state.accessToken && !state.refreshToken) {
    return { ok: false, code: 'AUTH', error: 'Faça login na extensão.' }
  }
  if (state.collectorEnabled === false) {
    return { ok: false, code: 'PAUSED', error: 'Coleta automática pausada.' }
  }
  if (Number(state.collectorPausedUntil) > Date.now()) {
    return { ok: false, code: 'PAUSED', error: 'Coleta pausada após desafio do Mercado Livre.' }
  }

  const queue = await apiRequest('/platforms/mercadolivre/capture/queue?limit=2')
  if (queue.status === 401) {
    // Só desloga quando o refresh foi DEFINITIVAMENTE recusado (ou não existe).
    // Falha de rede/5xx mantém a sessão e tenta de novo no próximo alarme.
    if (!queue.refreshRejected && state.refreshToken) {
      const error = 'Não consegui validar sua sessão agora. Tento de novo no próximo ciclo.'
      await chrome.storage.local.set({
        lastCollect: { at: Date.now(), reason: 'AUTH_TRANSIENT', error, captured: 0, failed: 0 },
      })
      return { ok: false, code: 'AUTH_TRANSIENT', error }
    }
    await chrome.storage.local.set({ accessToken: '', refreshToken: '' })
    return { ok: false, code: 'AUTH', error: 'Sessão expirada. Faça login de novo.' }
  }
  if (!queue.body?.success) {
    const error = queue.body?.message || `Fila indisponível (HTTP ${queue.status}).`
    await chrome.storage.local.set({
      lastCollect: { at: Date.now(), reason: 'QUEUE_ERROR', error, captured: 0, failed: 0 },
    })
    return { ok: false, error }
  }

  const data = queue.body.data || {}
  const items = Array.isArray(data.items) ? data.items.slice(0, 1) : []
  if (items.length === 0) {
    await chrome.storage.local.set({
      lastCollect: {
        at: Date.now(),
        reason: data.reason || 'NO_ITEMS',
        captured: 0,
        failed: 0,
        nextInSeconds: data.nextInSeconds ?? null,
        dailyLimit: data.dailyLimit ?? null,
        dailyRemaining: data.dailyRemaining ?? null,
      },
    })
    return { ok: true, captured: 0, reason: data.reason || 'NO_ITEMS' }
  }

  let captured = 0
  let failed = 0
  const results = []
  for (const item of items) {
    const started = Date.now()
    try {
      const skip = new Set(
        (Array.isArray(item.skipPermalinks) ? item.skipPermalinks : []).map(normalizeUrl),
      )
      const maxOffers = Math.max(1, Math.min(10, Number(item.maxOffers) || 5))

      // 1) Preferência: produtos do catálogo oficial (validados no navegador).
      let collected = null
      if (Array.isArray(item.candidates) && item.candidates.length > 0) {
        collected = await collectProductCandidates(item, skip, maxOffers)
      }
      // 2) Sem ofertas válidas (ou extensão antiga/sem candidatos): listagem.
      if (!collected || (!collected.challenge && collected.offers.length === 0)) {
        const candidateProbe = collected?.probe
        const listing = await collectListingOffers(item, skip, maxOffers)
        if (listing.challenge) {
          collected = listing
        } else if (listing.offers.length > 0) {
          collected = listing
        } else {
          collected = {
            ...listing,
            checked: collected?.checked ?? 0,
            // Mantém o diagnóstico dos dois caminhos (produtos verificados e
            // cards da listagem) para o suporte ver onde parou.
            probe: {
              ...(listing.probe || {}),
              ...(candidateProbe ? { checked: candidateProbe.checked ?? 0 } : {}),
            },
          }
        }
      }

      if (collected?.challenge) {
        await pauseCollector('CHALLENGE')
        results.push({ ok: false, challenge: true, ms: Date.now() - started })
        break
      }
      if (!collected || collected.offers.length === 0) {
        failed += 1
        results.push({
          ok: false,
          reason: 'NO_OFFERS',
          // Diagnóstico (popup): URL final aberta, nº de cards e produtos
          // verificados. 0 cards = listagem vazia/desafio; cards sem preço =
          // seletor mudou; checked > 0 = catálogo sem oferta disponível.
          probe: collected?.probe ?? null,
          ms: Date.now() - started,
        })
        await sleep(3_000)
        continue
      }
      for (const offer of collected.offers) {
        const saved = await apiRequest('/platforms/mercadolivre/capture', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            selectionId: item.selectionId,
            title: offer.title,
            price: offer.price,
            originalPrice: null,
            image: offer.image ?? null,
            permalink: offer.permalink,
            ...(offer.productId ? { productId: offer.productId } : {}),
          }),
        })
        if (saved.status === 429) {
          await pauseCollector('DAILY_LIMIT', 30 * 60 * 1000)
          results.push({ ok: false, reason: 'DAILY_LIMIT', ms: Date.now() - started })
          break
        }
        if (saved.status === 200 || saved.status === 201) {
          captured += 1
          results.push({ productId: offer.productId ?? null, ok: true, ms: Date.now() - started })
        } else {
          failed += 1
          results.push({
            productId: offer.productId ?? null,
            ok: false,
            reason: saved.body?.message || `HTTP ${saved.status}`,
            ms: Date.now() - started,
          })
        }
        await sleep(1_000)
      }
    } catch (error) {
      failed += 1
      results.push({
        ok: false,
        reason: error instanceof Error ? error.message : String(error),
        ms: Date.now() - started,
      })
    }
    await sleep(3_000)
  }

  await chrome.storage.local.set({
    lastCollect: {
      at: Date.now(),
      captured,
      failed,
      results,
      dailyLimit: data.dailyLimit ?? null,
      dailyRemaining: data.dailyRemaining ?? null,
    },
  })
  return { ok: true, captured, failed, results }
}

async function collectorStatus() {
  const state = await readConfig()
  const status = await apiRequest('/platforms/mercadolivre/capture/status').catch(() => null)
  return {
    ok: true,
    connected: Boolean(state.accessToken || state.refreshToken),
    email: state.email || null,
    enabled: state.collectorEnabled !== false,
    pausedUntil: Number(state.collectorPausedUntil) || 0,
    lastCollect: state.lastCollect || null,
    server: status?.body?.success ? status.body.data : null,
  }
}

async function toggleCollector(enabled) {
  await chrome.storage.local.set({
    collectorEnabled: Boolean(enabled),
    ...(enabled ? { collectorPausedUntil: 0 } : {}),
  })
  if (enabled) void ensureCollectorAlarm()
  return { ok: true, enabled: Boolean(enabled) }
}

chrome.runtime.onInstalled.addListener(() => {
  void migrateStoredApiBase()
  void restoreSessionIfNeeded().then(() => writeSessionBackup())
  void ensureCollectorAlarm()
})
chrome.runtime.onStartup.addListener(() => {
  void migrateStoredApiBase()
  void restoreSessionIfNeeded().then(() => writeSessionBackup())
  void ensureCollectorAlarm()
})
void migrateStoredApiBase()
void restoreSessionIfNeeded().then(() => writeSessionBackup())
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === COLLECT_ALARM) {
    void collectOnce().catch(() => undefined)
  }
})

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
    sessionEpoch += 1
    if (chrome.storage.session) void chrome.storage.session.remove(SESSION_MIRROR_KEY).catch(() => undefined)
    chrome.storage.local
      .clear()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }))
    return true
  }
  if (message?.type === 'vupia:collect-now') {
    collectOnce()
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }))
    return true
  }
  if (message?.type === 'vupia:collector-status') {
    collectorStatus()
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }))
    return true
  }
  if (message?.type === 'vupia:collector-toggle') {
    toggleCollector(message.enabled)
      .then(sendResponse)
      .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }))
    return true
  }
  return false
})
