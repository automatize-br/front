// ============================================================================
// Vupia — captura assistida do Mercado Livre.
//
// Roda na página do produto (já logada no ML do usuário) e envia título, preço,
// imagem e URL para a API. Nenhuma senha do ML é lida/armazenada: só o token da
// plataforma Vupia (configurado no popup da extensão).
// ============================================================================

(() => {
  if (window.__vupiaCaptureLoaded) return
  window.__vupiaCaptureLoaded = true

  const BUTTON_ID = 'vupia-capture-btn'
  const STATUS_ID = 'vupia-capture-status'
  let lastUrl = location.href
  let busy = false

  function meta(property) {
    const element =
      document.querySelector(`meta[property="${property}"]`) ||
      document.querySelector(`meta[name="${property}"]`)
    return element?.content?.trim() || null
  }

  function text(selector) {
    return document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() || null
  }

  /** "1.299" + "90" → 129990 (centavos). */
  function parseCents(fraction, cents) {
    const whole = String(fraction ?? '').replace(/[^\d]/g, '')
    if (!whole) return null
    const decimals = String(cents ?? '').replace(/[^\d]/g, '').padEnd(2, '0').slice(0, 2)
    const value = Number(whole) * 100 + Number(decimals)
    return Number.isFinite(value) && value > 0 ? value : null
  }

  function amountFrom(element) {
    if (!element) return null
    return parseCents(
      element.querySelector('.andes-money-amount__fraction')?.textContent,
      element.querySelector('.andes-money-amount__cents')?.textContent,
    )
  }

  function jsonLd() {
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const parsed = JSON.parse(script.textContent || '')
        const nodes = Array.isArray(parsed) ? parsed : [parsed]
        for (const node of nodes) {
          const offers = node?.offers
          const offer = Array.isArray(offers) ? offers[0] : offers
          const price = Number(offer?.price ?? offer?.lowPrice)
          if (Number.isFinite(price) && price > 0) {
            return {
              priceCents: Math.round(price * 100),
              title: typeof node?.name === 'string' ? node.name : null,
              image: Array.isArray(node?.image) ? node.image[0] : node?.image || null,
            }
          }
        }
      } catch {
        // JSON-LD inválido → tenta o próximo
      }
    }
    return null
  }

  function isProductPage() {
    if (
      /\/p\/MLB/i.test(location.pathname) ||
      /MLB-?\d+/i.test(location.pathname) ||
      /produto\.mercadolivre\.com\.br/i.test(location.hostname)
    ) {
      return true
    }
    // Painel de afiliados/slug sem o id na URL: identifica pelo próprio PDP.
    return Boolean(
      document.querySelector('h1.ui-pdp-title') &&
        document.querySelector('.ui-pdp-price, [data-testid="price-part"]'),
    )
  }

  function extract() {
    const ld = jsonLd()
    const canonical =
      document.querySelector('link[rel="canonical"]')?.href || meta('og:url') || location.href
    const cleanUrl = String(canonical).split('?')[0].split('#')[0]

    const rawTitle =
      text('h1.ui-pdp-title') ||
      ld?.title ||
      meta('og:title') ||
      document.title
    const title = String(rawTitle || '')
      .replace(/\s*\|\s*Mercado\s*Livre.*$/i, '')
      .replace(/\s*-\s*R\$\s*[\d.,]+\s*$/i, '')
      .trim()

    // Somente o preço do PRÓPRIO produto (nunca o primeiro da página: em
    // produto indisponível o 1º `.andes-money-amount` pode ser de um relacionado).
    const mainAmount =
      document.querySelector('.ui-pdp-price__second-line .andes-money-amount') ||
      document.querySelector('[data-testid="price-part"] .andes-money-amount') ||
      document.querySelector('.ui-pdp-price .andes-money-amount')
    const originalAmount = document.querySelector(
      '.ui-pdp-price__original-value .andes-money-amount',
    )

    const image =
      meta('og:image') ||
      ld?.image ||
      document.querySelector('img.ui-pdp-image')?.src ||
      null
    const productId =
      (cleanUrl.match(/(MLB-?\d+|MLBU\d+)/i) || location.href.match(/(MLB-?\d+|MLBU\d+)/i) || [])[1] ||
      null

    return {
      marketplace: 'mercadolivre',
      title: title || null,
      originalUrl: cleanUrl,
      currentPrice: amountFrom(mainAmount) ?? ld?.priceCents ?? null,
      originalPrice: amountFrom(originalAmount),
      images: image ? [image] : [],
      externalProductId: productId,
    }
  }

  function setStatus(message, kind) {
    const element = document.getElementById(STATUS_ID)
    if (!element) return
    element.textContent = message
    element.dataset.kind = kind || ''
  }

  function ensureButton() {
    const existing = document.getElementById(BUTTON_ID)
    if (!isProductPage()) {
      existing?.remove()
      return
    }
    if (existing) return

    const wrapper = document.createElement('div')
    wrapper.id = BUTTON_ID
    wrapper.innerHTML =
      '<button type="button" id="vupia-capture-action">Enviar para Vupia</button>' +
      `<div id="${STATUS_ID}" role="status"></div>`
    document.body.appendChild(wrapper)

    const action = wrapper.querySelector('#vupia-capture-action')
    action?.addEventListener('click', () => {
      void capture(action)
    })
  }

  async function capture(action) {
    if (busy) return
    const payload = extract()
    if (!payload.currentPrice) {
      setStatus('Preço não encontrado nesta página.', 'error')
      return
    }
    if (!payload.originalUrl) {
      setStatus('Link do produto não encontrado.', 'error')
      return
    }

    busy = true
    action.disabled = true
    action.textContent = 'Enviando…'
    setStatus('', '')

    chrome.runtime.sendMessage({ type: 'vupia:capture', payload }, (response) => {
      busy = false
      action.disabled = false
      action.textContent = 'Enviar para Vupia'

      if (chrome.runtime.lastError) {
        setStatus('Extensão sem comunicação. Recarregue a página.', 'error')
        return
      }
      if (response?.ok) {
        setStatus('Enviado ✓ Veja em Produtos.', 'ok')
        setTimeout(() => setStatus('', ''), 4000)
        return
      }
      if (response?.code === 'AUTH') {
        setStatus('Faça login na extensão (ícone no navegador).', 'error')
        return
      }
      setStatus(response?.error || 'Falha ao enviar.', 'error')
    })
  }

  /** Ofertas da LISTAGEM (search): só anúncios disponíveis, com preço. */
  function extractList() {
    const cards = [...document.querySelectorAll('div.poly-card, li.ui-search-layout__item')]
    const offers = []
    const seen = new Set()
    for (const card of cards) {
      const title = (card.querySelector('h2, .poly-component__title, .ui-search-item__title')?.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
      const linkEl = card.querySelector(
        'a.poly-component__title, a[href*="/p/"], a[href*="produto.mercadolivre"], a',
      )
      const link = linkEl?.href || ''
      const amount = card.querySelector(
        '.poly-price__current .andes-money-amount, [data-testid="price-part"] .andes-money-amount, .andes-money-amount',
      )
      const price = amountFrom(amount)
      if (!title || !link || !price) continue
      const clean = link.split('#')[0].split('?')[0]
      if (seen.has(clean)) continue
      seen.add(clean)
      const image = card.querySelector('img')?.src || null
      const idMatch = link.match(/(MLB-?\d+|MLBU\d+)/i)
      offers.push({
        title,
        price,
        permalink: clean,
        image,
        productId: idMatch ? idMatch[1].replace(/-/g, '').toUpperCase() : null,
      })
      // Coleta até 25 cards: a API manda os permalinks já capturados e o
      // background escolhe as 2 primeiras ofertas novas.
      if (offers.length >= 25) break
    }
    return offers
  }

  function isChallengePage() {
    if (/account-verification/i.test(location.href)) return true
    if (
      document.querySelector(
        '#account-verification, form[action*="account-verification"], [data-testid="account-verification"]',
      )
    ) {
      return true
    }
    const text = document.body?.innerText || ''
    const title = document.title || ''
    return /Para continuar|verifique que você não é um robô|Digite os caracteres|account-verification/i.test(
      `${title}
${text}`,
    )
  }

  // Usado pela página de teste (options.html) para extrair sem clique.
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'vupia:extract-list') {
      sendResponse({
        ok: true,
        offers: extractList(),
        challenge: isChallengePage(),
        url: location.href,
      })
      return true
    }
    if (message?.type !== 'vupia:extract') return false
    const payload = extract()
    sendResponse({
      ok: Boolean(payload.currentPrice),
      payload,
      challenge: isChallengePage(),
      url: location.href,
    })
    return true
  })

  ensureButton()
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href
    }
    ensureButton()
  }, 1500)
})()
