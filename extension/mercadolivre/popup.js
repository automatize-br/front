const DEFAULT_API = 'https://api-scrapping.vupia.com.br/api/v1'

const statusEl = document.getElementById('status')
const loginView = document.getElementById('login-view')
const connectedView = document.getElementById('connected-view')
const apiInput = document.getElementById('apiBaseUrl')
const emailInput = document.getElementById('email')
const passwordInput = document.getElementById('password')
const loginButton = document.getElementById('login')
const logoutButton = document.getElementById('logout')
const connectedEmail = document.getElementById('connected-email')
const collectorStatus = document.getElementById('collector-status')
const collectNowButton = document.getElementById('collect-now')
const toggleCollectorButton = document.getElementById('toggle-collector')

function setStatus(message, kind) {
  statusEl.textContent = message || ''
  statusEl.className = kind || ''
}

let collectorEnabled = true

function renderCollector(status) {
  if (!status) {
    collectorStatus.textContent = 'Coleta automática: verificando…'
    return
  }
  collectorEnabled = status.enabled !== false
  toggleCollectorButton.textContent = collectorEnabled ? 'Pausar' : 'Retomar'
  if (status.pausedUntil && status.pausedUntil > Date.now()) {
    const time = new Date(status.pausedUntil).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    collectorStatus.textContent = `Pausada até ${time} (desafio do Mercado Livre).`
    return
  }
  if (!collectorEnabled) {
    collectorStatus.textContent = 'Coleta automática pausada.'
    return
  }
  const server = status.server
  const daily = server ? ` · hoje ${server.capturedToday}/${server.dailyLimit}` : ''
  const last = status.lastCollect
  const reasons = {
    NO_ML_AUTOMATION: 'Adicione o Mercado Livre a uma automação para a coleta começar.',
    SEARCH_API_NOT_AUTHORIZED: 'Autorize a API oficial do Mercado Livre em Plataformas.',
    PLAN_LIMIT: 'Seu plano não inclui capturas do Mercado Livre.',
    DAILY_LIMIT: 'Limite diário de capturas do ML atingido. Volta após a meia-noite.',
    INTERVAL: 'Aguardando o intervalo entre coletas.',
    CATALOG_UNAVAILABLE: 'Catálogo do ML indisponível no momento.',
    NO_PRODUCTS: 'Nenhum produto novo para capturar agora.',
    NO_OFFERS: 'Nenhuma oferta nova com preço na listagem. Tento de novo no próximo ciclo.',
    QUEUE_ERROR: 'Não foi possível consultar a fila agora.',
    CHALLENGE: 'Coleta pausada após verificação do Mercado Livre.',
    DISABLED: 'Captura do Mercado Livre desativada.',
  }
  if (last && (last.captured ?? 0) === 0 && last.reason) {
    collectorStatus.textContent = reasons[last.reason] || 'Nenhum produto para capturar agora.'
    return
  }
  const lastText =
    last && last.at
      ? ` · última: ${last.captured ?? 0}/${(last.captured ?? 0) + (last.failed ?? 0)} às ${new Date(last.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
      : ''
  collectorStatus.textContent = `Coleta automática ativa${daily}${lastText}`
}

async function refreshCollectorStatus() {
  const status = await send({ type: 'vupia:collector-status' })
  renderCollector(status)
  return status
}

function showConnected(email) {
  loginView.hidden = true
  connectedView.hidden = false
  connectedEmail.textContent = email || ''
  setStatus('Conectado.', 'ok')
  void refreshCollectorStatus()
}

function showLogin() {
  loginView.hidden = false
  connectedView.hidden = true
}

function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message })
        return
      }
      resolve(response)
    })
  })
}

async function load() {
  const state = await chrome.storage.local.get(['apiBaseUrl', 'accessToken', 'email'])
  apiInput.value = state.apiBaseUrl || DEFAULT_API
  if (state.accessToken) showConnected(state.email)
  else showLogin()
}

loginView.addEventListener('submit', async (event) => {
  event.preventDefault()
  const email = emailInput.value.trim()
  const password = passwordInput.value
  if (!email || !password) {
    setStatus('Informe e-mail e senha.', 'error')
    return
  }
  loginButton.disabled = true
  setStatus('Entrando…')
  const response = await send({
    type: 'vupia:login',
    apiBaseUrl: apiInput.value.trim(),
    email,
    password,
  })
  loginButton.disabled = false
  if (response?.ok) {
    passwordInput.value = ''
    showConnected(response.email)
    void refreshCollectorStatus()
  } else {
    setStatus(response?.error || 'Falha no login.', 'error')
  }
})

logoutButton.addEventListener('click', async () => {
  await send({ type: 'vupia:logout' })
  showLogin()
  setStatus('Você saiu da extensão.')
})

collectNowButton.addEventListener('click', async () => {
  collectNowButton.disabled = true
  collectorStatus.textContent = 'Coletando… pode levar até 1 minuto.'
  const response = await send({ type: 'vupia:collect-now' })
  collectNowButton.disabled = false
  if (response?.code === 'AUTH') {
    setStatus('Faça login na extensão.', 'error')
    return
  }
  if (response?.ok) {
    collectorStatus.textContent = `Coleta concluída: ${response.captured ?? 0} capturado(s), ${response.failed ?? 0} falha(s).`
    setTimeout(() => void refreshCollectorStatus(), 1500)
  } else {
    collectorStatus.textContent = response?.error || 'Não foi possível coletar.'
  }
})

toggleCollectorButton.addEventListener('click', async () => {
  const response = await send({ type: 'vupia:collector-toggle', enabled: !collectorEnabled })
  if (response?.ok) {
    collectorEnabled = Boolean(response.enabled)
    toggleCollectorButton.textContent = collectorEnabled ? 'Pausar' : 'Retomar'
    collectorStatus.textContent = collectorEnabled
      ? 'Coleta automática retomada.'
      : 'Coleta automática pausada.'
  }
})

document.getElementById('open-poc').addEventListener('click', () => {
  chrome.runtime.openOptionsPage()
})

void load()
