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

function setStatus(message, kind) {
  statusEl.textContent = message || ''
  statusEl.className = kind || ''
}

function showConnected(email) {
  loginView.hidden = true
  connectedView.hidden = false
  connectedEmail.textContent = email || ''
  setStatus('Conectado.', 'ok')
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
  } else {
    setStatus(response?.error || 'Falha no login.', 'error')
  }
})

logoutButton.addEventListener('click', async () => {
  await send({ type: 'vupia:logout' })
  showLogin()
  setStatus('Você saiu da extensão.')
})

document.getElementById('open-poc').addEventListener('click', () => {
  chrome.runtime.openOptionsPage()
})

void load()
