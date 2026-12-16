// ============================================================================
// Vupia — captura assistida do Mercado Livre.
//
// Roda na página do produto (já logada no ML do usuário) e na LISTAGEM do
// Mercado Livre: envia título, preço, imagem e URL para a API. Nenhuma senha
// do ML é lida/armazenada: só o token da plataforma Vupia (configurado no
// popup da extensão).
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
        setStatus('Enviado ✓ Veja em Minhas ofertas.', 'ok')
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

  /** URL de imagem REAL do card (o ML usa lazy-load: `src` pode ser data:). */
  function imageFrom(card) {
    const img =
      card.querySelector('img.poly-component__picture') ||
      card.querySelector('.poly-component__picture-container img') ||
      card.querySelector('img')
    if (!img) return null
    const srcset = (value) => {
      if (!value) return null
      const urls = String(value)
        .split(',')
        .map((part) => part.trim().split(/\s+/)[0])
        .filter((url) => /^https?:\/\//i.test(url))
      return urls.length > 0 ? urls[urls.length - 1] : null
    }
    const candidates = [
      img.getAttribute('data-src'),
      img.getAttribute('src'),
      srcset(img.getAttribute('data-srcset')),
      srcset(img.getAttribute('srcset')),
    ]
    for (const candidate of candidates) {
      // `data:`/`blob:` (placeholder de lazy-load) não serve para o disparo.
      if (candidate && /^https?:\/\//i.test(candidate)) return candidate
    }
    return null
  }

  /**
   * Link de ENCAMINHAMENTO/afiliado/publicidade (`click1`, `publicidade`,
   * `/mclics/`, `/sec/`, `meli.la`): não é o produto. Cards patrocinados do ML
   * trazem `publicidade.mercadolivre.com.br/` (raiz) e isso virava oferta com
   * link quebrado no grupo.
   */
  function isWrapperLink(href) {
    return /click1\.mercadolivre|publicidade\.mercadolivre|\/mclics\/|\/sec\/|\/social\/|meli\.la/i.test(
      String(href || ''),
    )
  }

  function isProductLink(href) {
    try {
      const url = new URL(href)
      if (!/(^|\.)mercadolivre\.com(\.br)?$/i.test(url.hostname)) return false
      if (isWrapperLink(href)) return false
      const path = url.pathname.replace(/\/+$/, '')
      if (!path) return false
      return /MLB-?\d+|MLBU\d+|\/p\/MLB|\/up\/MLBU/i.test(path)
    } catch {
      return false
    }
  }

  /**
   * Link do anúncio no card. Prioriza o link DIRETO do produto: o card do ML
   * pode trazer também o link de rastreio `click1.ml.../count?matt_*` (que só
   * abre para quem tem a sessão) — capturá-lo fazia a oferta sair com uma URL
   * de contagem crua no disparo, sem encurtar.
   */
  function linkFrom(card) {
    const anchors = [...card.querySelectorAll('a[href]')]
    const direct =
      anchors.find(
        (anchor) =>
          /produto\.mercadolivre|mercadolivre\.com\.br\/.+\/p\/MLB|\/up\/MLBU/i.test(anchor.href) &&
          isProductLink(anchor.href),
      ) ||
      anchors.find(
        (anchor) =>
          /a\.poly-component__title|ui-search-link|poly-component__picture/i.test(anchor.className) &&
          isProductLink(anchor.href),
      ) ||
      anchors.find((anchor) => isProductLink(anchor.href))
    // Sem link DIRETO de produto, descarta o card: nunca devolve link de
    // rastreio/publicidade como se fosse o anúncio.
    return direct?.href || ''
  }

  /** Ofertas da LISTAGEM (search): só anúncios disponíveis, com preço. */
  function extractList() {
    const cards = [
      ...document.querySelectorAll(
        'div.poly-card, li.ui-search-layout__item, div.ui-search-result, .ui-search-result__wrapper',
      ),
    ]
    const offers = []
    const seen = new Set()
    for (const card of cards) {
      const title = (
        card.querySelector(
          'h2.poly-component__title, .poly-component__title, .ui-search-item__title, h2',
        )?.textContent || ''
      )
        .replace(/\s+/g, ' ')
        .trim()
      const link = linkFrom(card)
      const amount =
        card.querySelector('.poly-price__current .andes-money-amount') ||
        card.querySelector('[data-testid="price-part"] .andes-money-amount') ||
        card.querySelector('.andes-money-amount')
      const price = amountFrom(amount)
      if (!title || !link || !price) continue
      const clean = link.split('#')[0].split('?')[0]
      // Só sobrou link de rastreio (`click1.../count`, `/sec/…`): não é o
      // anúncio e não abre para terceiros — capturar isso só gerava disparo
      // com URL de contagem crua.
      if (isWrapperLink(clean)) continue
      const idMatch = clean.match(/(MLB-?\d+|MLBU\d+)/i) || link.match(/(MLB-?\d+|MLBU\d+)/i)
      const productId = idMatch ? idMatch[1].replace(/-/g, '').toUpperCase() : null
      const key = productId || clean
      if (seen.has(key)) continue
      seen.add(key)
      offers.push({
        title,
        price,
        permalink: clean,
        image: imageFrom(card),
        productId,
      })
      // Lê até 50 cards (uma página inteira). A API manda os permalinks já
      // capturados e o background escolhe o lote de ofertas NOVAS.
      if (offers.length >= 50) break
    }
    return offers
  }

  /**
   * Página de PRODUTO/catálogo (o ML às vezes redireciona a busca para `/p/...`).
   * Sem cards de listagem a rodada queimava com NO_OFFERS mesmo com o preço
   * visível; aqui a página vira UMA oferta válida.
   */
  function offerFromProductPage() {
    const payload = extract()
    if (!payload.currentPrice || !payload.originalUrl) return []
    if (!isProductLink(payload.originalUrl) && !isProductLink(location.href)) return []
    const idMatch =
      payload.originalUrl.match(/(MLB-?\d+|MLBU\d+)/i) ||
      location.href.match(/(MLB-?\d+|MLBU\d+)/i)
    return [
      {
        title: payload.title,
        price: payload.currentPrice,
        permalink: payload.originalUrl,
        image: payload.images?.[0] ?? null,
        productId: idMatch ? idMatch[1].replace(/-/g, '').toUpperCase() : null,
      },
    ]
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
      let offers = extractList()
      // O ML pode redirecionar a listagem para uma página de PRODUTO/catálogo.
      // Sem cards, a própria página ainda vale uma oferta (antes virava
      // NO_OFFERS e a rodada era perdida).
      if (offers.length === 0) offers = offerFromProductPage()
      sendResponse({
        ok: offers.length > 0,
        offers,
        challenge: isChallengePage(),
        url: location.href,
        // Diagnóstico: quantos cards a página tinha (0 = listagem vazia/desafio;
        // cards sem preço = seletor do card mudou).
        cards: document.querySelectorAll(
          'div.poly-card, li.ui-search-layout__item, div.ui-search-result',
        ).length,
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
