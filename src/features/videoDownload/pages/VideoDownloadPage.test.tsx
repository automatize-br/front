import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderView } from '../../../test/render.tsx'
import { videoDownloadApi } from '../../../services/videoDownloadApi.ts'
import VideoDownloadPage from '../pages/VideoDownloadPage.tsx'
import type { IVideoResolveResult } from '../../../types/videoDownload.ts'

vi.mock('../../../services/videoDownloadApi.ts', () => ({
  videoDownloadApi: {
    resolve: vi.fn(),
    fileUrl: (token: string) => `/api/v1/video-downloads/file?token=${token}`,
  },
}))

const result: IVideoResolveResult = {
  platform: 'instagram',
  title: 'Meu vídeo',
  thumbnail: null,
  durationSec: 28,
  ext: 'mp4',
  sourceUrl: 'https://www.instagram.com/reel/abc',
  downloadToken: 'abc',
}

async function renderPage(): Promise<{ container: HTMLElement; unmount: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return renderView(
    <QueryClientProvider client={client}>
      <VideoDownloadPage />
    </QueryClientProvider>,
  )
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

async function submit(container: HTMLElement): Promise<void> {
  const form = container.querySelector('form')
  if (!form) throw new Error('Formulário não encontrado')
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await flush()
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await flush()
}

function field(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('#video-url')
  if (!input) throw new Error('Campo não encontrado')
  return input
}

function button(container: HTMLElement, label: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((item) => item.textContent?.includes(label))
  if (!found) throw new Error(`Botão não encontrado: ${label}`)
  return found
}

describe('videoDownload — VideoDownloadPage', () => {
  beforeEach(() => {
    vi.mocked(videoDownloadApi.resolve).mockReset()
  })

  it('mostra erro local para link sem https', async () => {
    const { container, unmount } = await renderPage()

    await type(field(container), 'instagram.com/reel/abc')
    await submit(container)

    expect(container.textContent).toContain('Cole um link válido, começando com https://')
    expect(videoDownloadApi.resolve).not.toHaveBeenCalled()
    await unmount()
  })

  it('resolve o link e mostra título, plataforma, duração e download', async () => {
    vi.mocked(videoDownloadApi.resolve).mockResolvedValue(result)
    const { container, unmount } = await renderPage()

    await type(field(container), 'https://www.instagram.com/reel/abc')
    await submit(container)

    const text = container.textContent ?? ''
    expect(videoDownloadApi.resolve).toHaveBeenCalledWith('https://www.instagram.com/reel/abc')
    expect(text).toContain('Pronto para baixar')
    expect(text).toContain('Vídeo encontrado')
    expect(text).toContain('Meu vídeo')
    expect(text).toContain('Instagram')
    expect(text).toContain('MP4 · 00:28')

    const download = container.querySelector('a[download]')
    expect(download?.getAttribute('href')).toBe('/api/v1/video-downloads/file?token=abc')
    expect(download?.textContent).toContain('Baixar vídeo')
    await unmount()
  })

  it('mostra a mensagem de erro da api', async () => {
    vi.mocked(videoDownloadApi.resolve).mockRejectedValue(
      Object.assign(new Error('Request failed'), {
        response: {
          status: 404,
          data: {
            success: false,
            message: 'Este vídeo é privado ou foi removido.',
            code: 'VIDEO_NOT_FOUND',
          },
        },
      }),
    )
    const { container, unmount } = await renderPage()

    await type(field(container), 'https://www.instagram.com/reel/privado')
    await submit(container)

    expect(container.textContent).toContain('Este vídeo é privado ou foi removido.')
    expect(container.textContent).not.toContain('Pronto para baixar')
    await unmount()
  })

  it('limpa o resultado e o campo em Buscar outro', async () => {
    vi.mocked(videoDownloadApi.resolve).mockResolvedValue(result)
    const { container, unmount } = await renderPage()

    await type(field(container), 'https://www.instagram.com/reel/abc')
    await submit(container)
    await click(button(container, 'Buscar outro'))

    expect(container.textContent).not.toContain('Pronto para baixar')
    expect(container.textContent).toContain('Plataformas disponíveis')
    expect(field(container).value).toBe('')
    expect(document.activeElement).toBe(field(container))
    await unmount()
  })
})
