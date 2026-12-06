// ============================================================================
// POC de coleta automática: abre até 5 produtos do ML em abas ocultas, extrai
// título/preço/imagem e mede sucesso/tempo/desafio. NÃO envia nada para a API.
// ============================================================================

const DEFAULT_URLS = [
  'https://www.mercadolivre.com.br/p/MLB37580942',
  'https://www.mercadolivre.com.br/p/MLB27497150',
  'https://www.mercadolivre.com.br/p/MLB50181722',
  'https://www.mercadolivre.com.br/p/MLB72057588',
  'https://www.mercadolivre.com.br/p/MLB63095707',
]

const urlsInput = document.getElementById('urls')
const delayInput = document.getElementById('delay')
const runButton = document.getElementById('run')
const copyButton = document.getElementById('copy')
const summary = document.getElementById('summary')
const resultsBody = document.getElementById('results')
const jsonOutput = document.getElementById('json')

urlsInput.value = DEFAULT_URLS.join('\n')

let results = []
let running = false

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function shortUrl(url) {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname + parsed.search
    return path.length > 64 ? `${path.slice(0, 64)}…` : path
  } catch {
    return url
  }
}

function formatPrice(cents) {
  if (typeof cents !== 'number') return '—'
  return `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`
}

function render() {
  resultsBody.textContent = ''
  results.forEach((result, index) => {
    const row = document.createElement('tr')

    const number = document.createElement('td')
    number.textContent = String(index + 1)
    row.appendChild(number)

    const product = document.createElement('td')
    product.className = 'mono'
    product.textContent = result.title || shortUrl(result.url)
    product.title = result.url
    row.appendChild(product)

    const price = document.createElement('td')
    price.textContent = formatPrice(result.price)
    row.appendChild(price)

    const time = document.createElement('td')
    time.textContent = `${result.ms} ms`
    row.appendChild(time)

    const challenge = document.createElement('td')
    const challengePill = document.createElement('span')
    challengePill.className = result.challenge ? 'pill warn' : 'pill ok'
    challengePill.textContent = result.challenge ? 'sim' : 'não'
    challenge.appendChild(challengePill)
    row.appendChild(challenge)

    const status = document.createElement('td')
    const statusPill = document.createElement('span')
    statusPill.className = result.ok ? 'pill ok' : 'pill bad'
    statusPill.textContent = result.ok ? 'com preço' : 'sem preço'
    status.appendChild(statusPill)
    if (result.error) {
      const error = document.createElement('div')
      error.className = 'hint'
      error.textContent = result.error
      status.appendChild(error)
    }
    row.appendChild(status)

    resultsBody.appendChild(row)
  })

  if (results.length === 0) {
    summary.textContent = running ? 'Executando…' : 'Aguardando o teste…'
    return
  }

  const success = results.filter((result) => result.ok).length
  const challenges = results.filter((result) => result.challenge).length
  const average = Math.round(results.reduce((total, result) => total + result.ms, 0) / results.length)
  summary.innerHTML = ''
  const okPart = document.createElement('span')
  okPart.className = success === results.length ? 'ok' : success > 0 ? 'warn' : 'bad'
  okPart.textContent = `${success}/${results.length} com preço`
  summary.appendChild(okPart)
  summary.appendChild(document.createTextNode(` · ${challenges} desafio(s) · média ${average} ms`))

  jsonOutput.style.display = 'block'
  jsonOutput.value = JSON.stringify(
    {
      date: new Date().toISOString(),
      total: results.length,
      success,
      challenges,
      averageMs: average,
      results,
    },
    null,
    2,
  )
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

async function extractFrom(tabId) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { type: 'vupia:extract' })
      if (response) return response
    } catch {
      // content script ainda não pronto
    }
    await sleep(1200)
  }
  return null
}

async function run() {
  if (running) return
  const urls = urlsInput.value
    .split(/\s+/)
    .map((line) => line.trim())
    .filter((line) => /^https?:\/\//i.test(line))
    .slice(0, 5)
  if (urls.length === 0) {
    summary.textContent = 'Informe pelo menos uma URL de produto.'
    return
  }

  running = true
  runButton.disabled = true
  results = []
  render()

  for (const url of urls) {
    const started = Date.now()
    let tabId = null
    try {
      const tab = await chrome.tabs.create({ url, active: false })
      tabId = tab.id
      const complete = await waitForComplete(tabId, 25_000)
      if (!complete) throw new Error('timeout ao carregar')
      await sleep(2_500) // deixa o SPA pintar o preço
      const response = await extractFrom(tabId)
      if (!response) throw new Error('content script não respondeu')
      results.push({
        url,
        title: response.payload?.title ?? '',
        price: response.payload?.currentPrice ?? null,
        challenge: Boolean(response.challenge),
        ok: Boolean(response.ok),
        ms: Date.now() - started,
        error: null,
      })
    } catch (error) {
      results.push({
        url,
        title: '',
        price: null,
        challenge: false,
        ok: false,
        ms: Date.now() - started,
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      if (tabId !== null) await chrome.tabs.remove(tabId).catch(() => undefined)
    }
    render()
    await sleep(Math.max(1_000, Number(delayInput.value) || 4_000))
  }

  running = false
  runButton.disabled = false
}

runButton.addEventListener('click', () => {
  void run()
})

copyButton.addEventListener('click', async () => {
  if (!jsonOutput.value) return
  await navigator.clipboard.writeText(jsonOutput.value)
  copyButton.textContent = 'Copiado ✓'
  setTimeout(() => {
    copyButton.textContent = 'Copiar resultado'
  }, 1_500)
})

render()
