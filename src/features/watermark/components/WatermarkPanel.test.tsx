import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView, click } from '../../../test/render.tsx'
import { watermarkApi } from '../../../services/watermarkApi.ts'
import WatermarkPanel from './WatermarkPanel.tsx'
import type { IWatermarkSettings } from '../../../types/watermark.ts'

vi.mock('../../../services/watermarkApi.ts', () => ({
  watermarkApi: {
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    uploadLogo: vi.fn(),
    deleteLogo: vi.fn(),
    getLogoBlobUrl: vi.fn(),
  },
}))

const defaults: IWatermarkSettings = {
  enabled: false,
  mode: 'text',
  text: '',
  position: 'top-left',
  size: 'small',
  opacity: 80,
  contrastBackground: true,
  applyTo: { manual: true, scheduled: true, autoOffers: true, copier: true },
  hasLogo: false,
  logoUpdatedAt: null,
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function renderPanel(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const result = await renderView(
    <QueryClientProvider client={client}>
      <WatermarkPanel />
    </QueryClientProvider>,
  )
  await flush()
  return result
}

function buttonByText(container: HTMLElement, label: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
    item.textContent?.includes(label),
  )
  if (!button) throw new Error(`Botão não encontrado: ${label}`)
  return button
}

function switchByLabel(container: HTMLElement, label: string): HTMLButtonElement {
  const toggle = container.querySelector<HTMLButtonElement>(`button[role="switch"][aria-label="${label}"]`)
  if (!toggle) throw new Error(`Toggle não encontrado: ${label}`)
  return toggle
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await flush()
}

describe('watermark — WatermarkPanel', () => {
  beforeEach(() => {
    vi.mocked(watermarkApi.getSettings).mockReset()
    vi.mocked(watermarkApi.saveSettings).mockReset()
    vi.mocked(watermarkApi.uploadLogo).mockReset()
    vi.mocked(watermarkApi.deleteLogo).mockReset()
    vi.mocked(watermarkApi.getLogoBlobUrl).mockReset()

    vi.mocked(watermarkApi.getSettings).mockResolvedValue(defaults)
    vi.mocked(watermarkApi.getLogoBlobUrl).mockResolvedValue(null)
    vi.mocked(watermarkApi.saveSettings).mockResolvedValue(defaults)
  })

  it('salvar envia a configuração escolhida', async () => {
    const { container, unmount } = await renderPanel()

    await click(switchByLabel(container, "Ativar marca d'água"))
    await flush()
    await click(buttonByText(container, 'Inferior direito'))
    await flush()

    const input = container.querySelector<HTMLInputElement>('input[placeholder="@seuperfil"]')
    if (!input) throw new Error('Campo de texto da marca não encontrado')
    await type(input, '@minhamarca')

    await click(buttonByText(container, 'Salvar alterações'))
    await flush()

    expect(watermarkApi.saveSettings).toHaveBeenCalledWith({
      enabled: true,
      mode: 'text',
      text: '@minhamarca',
      position: 'bottom-right',
      size: 'small',
      opacity: 80,
      contrastBackground: true,
      applyTo: { manual: true, scheduled: true, autoOffers: true, copier: true },
    })
    await unmount()
  })

  it('ligar sem texto mostra o aviso de texto obrigatório', async () => {
    vi.mocked(watermarkApi.saveSettings).mockRejectedValue({
      response: {
        status: 400,
        data: { success: false, message: 'Texto obrigatório', code: 'VALIDATION_ERROR' },
      },
    })
    const { container, unmount } = await renderPanel()

    await click(switchByLabel(container, "Ativar marca d'água"))
    await flush()
    await click(buttonByText(container, 'Salvar alterações'))
    await flush()

    expect(container.textContent).toContain('Preencha o texto da marca.')
    await unmount()
  })
})
