import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'

// ============================================================================
// Extensão do Mercado Livre — extração da LISTAGEM (content.js).
//
// O content.js roda como script de extensão (IIFE + chrome.runtime). Aqui ele é
// carregado no jsdom com um `chrome` de mentira e a extração é chamada pela
// mesma mensagem que o background usa (`vupia:extract-list`), para valer como
// teste de regressão do contrato real.
// ============================================================================

const source = readFileSync(
  join(process.cwd(), '..', 'extension', 'mercadolivre', 'content.js'),
  'utf8',
)

type SendResponse = (response: unknown) => void
type MessageListener = (
  message: { type?: string },
  sender: unknown,
  sendResponse: SendResponse,
) => boolean

interface ExtractedOffer {
  title: string
  price: number
  originalPrice: number | null
  permalink: string
  image: string | null
  productId: string | null
  section: string | null
}

function loadContentScript(): MessageListener {
  let listener: MessageListener | null = null
  const chrome = {
    runtime: {
      onMessage: {
        addListener: (fn: MessageListener) => {
          listener = fn
        },
      },
    },
  }
  // jsdom já tem window/document/location; o intervalo de 1,5 s não interessa.
  ;(window as unknown as { __vupiaCaptureLoaded?: boolean }).__vupiaCaptureLoaded = false
  new Function('chrome', 'setInterval', source)(chrome, () => 0)
  if (!listener) throw new Error('content.js não registrou o listener')
  return listener
}

function extractList(listener: MessageListener): { ok: boolean; offers: ExtractedOffer[] } {
  let response: { ok: boolean; offers: ExtractedOffer[] } | null = null
  listener({ type: 'vupia:extract-list' }, {}, (value) => {
    response = value as { ok: boolean; offers: ExtractedOffer[] }
  })
  if (!response) throw new Error('sem resposta do content.js')
  return response
}

function render(html: string) {
  document.body.innerHTML = `<ul class="ui-search-layout">${html}</ul>`
}

const PRICE = `
  <span class="andes-money-amount">
    <span class="andes-money-amount__fraction">1.299</span>
    <span class="andes-money-amount__cents">90</span>
  </span>`

async function offersFrom(html: string): Promise<ExtractedOffer[]> {
  render(html)
  return extractList(loadContentScript()).offers
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('content.js — extração da listagem do Mercado Livre', () => {
  it('usa o link DIRETO do produto (não o click1 de rastreio) e a imagem lazy-load', async () => {
    // Regressão: o card do ML traz o enlace `click1.../count?matt_*`; capturá-lo
    // fazia o disparo sair com a URL de contagem crua (e sem encurtar).
    const offers = await offersFrom(`
      <li class="ui-search-layout__item">
        <div class="poly-card">
          <a href="https://click1.mercadolivre.com.br/mclcs/clicks/external/MLB/count?matt_word=x">
            <img class="poly-component__picture" src="data:image/gif;base64,R0lGOD" data-src="https://http2.mlstatic.com/D_Q_NP_2X_1-MLB1-1.webp" />
          </a>
          <a class="poly-component__title" href="https://produto.mercadolivre.com.br/MLB-1234567890-celular-_JM?tracking=abc#wid=1">
            Celular Teste 128GB
          </a>
          ${PRICE}
        </div>
      </li>`)

    expect(offers).toHaveLength(1)
    expect(offers[0]).toEqual({
      title: 'Celular Teste 128GB',
      price: 129990,
      originalPrice: null,
      permalink: 'https://produto.mercadolivre.com.br/MLB-1234567890-celular-_JM',
      image: 'https://http2.mlstatic.com/D_Q_NP_2X_1-MLB1-1.webp',
      productId: 'MLB1234567890',
      section: null,
    })
  })

  it('card só com link de rastreio (click1) é ignorado (não gera oferta quebrada)', async () => {
    const offers = await offersFrom(`
      <li class="ui-search-layout__item">
        <div class="poly-card">
          <h2 class="poly-component__title">Produto com link de contagem</h2>
          <a href="https://click1.mercadolivre.com.br/mclcs/clicks/external/MLB/count?matt_word=x">ver</a>
          ${PRICE}
        </div>
      </li>`)

    expect(offers).toHaveLength(0)
  })

  it('imagem: ignora o `src` data: e usa o `srcset` (http)', async () => {
    const offers = await offersFrom(`
      <li class="ui-search-layout__item">
        <div class="poly-card">
          <a class="poly-component__title" href="https://www.mercadolivre.com.br/p/MLB999">Fone Bluetooth</a>
          <img class="poly-component__picture"
               src="data:image/gif;base64,R0lGOD"
               srcset="https://http2.mlstatic.com/D_Q_NP_2X_2-MLB2-2.webp 1x, https://http2.mlstatic.com/D_NQ_NP_2X_3-MLB3-3.webp 2x" />
          ${PRICE}
        </div>
      </li>`)

    expect(offers[0]?.image).toBe('https://http2.mlstatic.com/D_NQ_NP_2X_3-MLB3-3.webp')
    expect(offers[0]?.productId).toBe('MLB999')
  })
})
