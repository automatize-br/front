import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  CheckCircle2,
  ChevronRight,
  Clipboard,
  ClipboardPaste,
  Download,
  ExternalLink,
  Info,
  Link as LinkIcon,
  Search,
  Video,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { videoDownloadApi } from '../../../services/videoDownloadApi.ts'
import { VIDEO_PLATFORM_LABELS } from '../../../types/videoDownload.ts'
import type { VideoPlatform } from '../../../types/videoDownload.ts'
import { PLATFORM_LOGOS } from '../../settings/platformLogos.ts'

const PLATFORMS: VideoPlatform[] = ['instagram', 'tiktok', 'pinterest', 'facebook', 'shopee', 'youtube']
const COMING_SOON: ReadonlySet<VideoPlatform> = new Set<VideoPlatform>(['shopee', 'youtube'])

const STEPS: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'Copie o link',
    description: 'Copie o link do vídeo na plataforma original.',
    icon: LinkIcon,
  },
  {
    title: 'Cole aqui',
    description: 'Cole no campo acima e clique em Buscar vídeo.',
    icon: Clipboard,
  },
  {
    title: 'Baixe o vídeo',
    description: 'Salve o arquivo no seu dispositivo.',
    icon: Download,
  },
]

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.5V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z" />
    </svg>
  )
}

function YoutubeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="M10 9.5v5l4.5-2.5L10 9.5Z" fill="currentColor" stroke="none" />
    </svg>
  )
}

function PlatformIcon({ platform, className = 'size-5' }: { platform: VideoPlatform; className?: string }) {
  if (platform === 'shopee') {
    const logo = PLATFORM_LOGOS.shopee
    return logo ? (
      <img src={logo} alt="" aria-hidden className={`${className} object-contain`} />
    ) : (
      <span className={`grid ${className} place-items-center rounded-full bg-hover text-[8px] font-bold text-muted`}>
        S
      </span>
    )
  }
  if (platform === 'instagram') return <InstagramIcon className={`${className} text-primary`} />
  if (platform === 'facebook') return <FacebookIcon className={`${className} text-[#1877F2]`} />
  if (platform === 'youtube') return <YoutubeIcon className={`${className} text-[#FF0000]`} />
  return (
    <span
      className={`grid ${className} place-items-center rounded-full text-[8px] font-bold text-white ${
        platform === 'tiktok' ? 'bg-[#010101]' : 'bg-[#E60023]'
      }`}
      aria-hidden
    >
      {VIDEO_PLATFORM_LABELS[platform].slice(0, 1)}
    </span>
  )
}

export default function VideoDownloadPage() {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const resolve = useMutation({
    mutationFn: (value: string) => videoDownloadApi.resolve(value),
    onSuccess: () => setError(null),
    onError: (mutationError) => setError(toApiError(mutationError).message),
  })

  const result = resolve.data
  const canPaste = typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function'

  function search(value: string) {
    const trimmed = value.trim()
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Cole um link válido, começando com https://')
      return
    }
    setError(null)
    resolve.mutate(trimmed)
  }

  function reset() {
    resolve.reset()
    setUrl('')
    setError(null)
    inputRef.current?.focus()
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        setUrl(text.trim())
        setError(null)
      }
    } catch {
      return
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Baixar vídeos</h1>
        <p className="mt-1 text-sm text-muted">Cole o link e baixe o vídeo no seu celular ou computador.</p>
      </div>

      <Card className="p-5">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            search(url)
          }}
        >
          <div>
            <label htmlFor="video-url" className="mb-3 block text-base font-semibold text-ink">
              Link do vídeo
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <LinkIcon
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden
                />
                <input
                  ref={inputRef}
                  id="video-url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="Cole o link do vídeo aqui..."
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value)
                    if (error) setError(null)
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'video-url-error' : undefined}
                  className={`h-11 w-full rounded-lg border bg-surface pl-10 ${
                    canPaste ? 'pr-20' : 'pr-3.5'
                  } text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                    error ? 'border-danger focus:border-danger' : 'border-line-strong focus:border-primary'
                  }`}
                />
                {canPaste ? (
                  <button
                    type="button"
                    onClick={() => void paste()}
                    className="absolute right-1.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-info"
                  >
                    <ClipboardPaste className="size-3.5" aria-hidden />
                    Colar
                  </button>
                ) : null}
              </div>
              {result ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={reset}
                  className="h-11 w-full shrink-0 sm:w-auto"
                >
                  <Search className="size-4" aria-hidden />
                  Buscar outro
                </Button>
              ) : (
                <Button
                  type="submit"
                  loading={resolve.isPending}
                  disabled={!url.trim()}
                  className="h-11 w-full shrink-0 sm:w-auto"
                >
                  <Search className="size-4" aria-hidden />
                  Buscar vídeo
                </Button>
              )}
            </div>
            {error ? (
              <p id="video-url-error" className="mt-1.5 text-sm text-danger" aria-live="polite">
                {error}
              </p>
            ) : null}
          </div>
        </form>
      </Card>

      {result ? (
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <CheckCircle2 className="size-4 text-success" aria-hidden />
            Pronto para baixar
          </h2>
          <div className="mt-4 flex gap-4">
            {result.thumbnail ? (
              <img
                src={result.thumbnail}
                alt=""
                className="aspect-[9/16] w-24 shrink-0 rounded-xl sm:w-40 bg-hover object-cover"
              />
            ) : (
              <span className="grid aspect-[9/16] w-24 shrink-0 place-items-center sm:w-40 rounded-xl bg-hover">
                <Video className="size-8 text-muted" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-hover px-2.5 py-1 text-xs font-medium text-ink">
                <PlatformIcon platform={result.platform} className="size-4" />
                {VIDEO_PLATFORM_LABELS[result.platform]}
              </span>
              <p className="mt-2 text-xs text-muted">Vídeo encontrado</p>
              <p className="mt-1 line-clamp-2 font-semibold text-ink">
                {result.title?.trim() || `Vídeo do ${VIDEO_PLATFORM_LABELS[result.platform]}`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {result.durationSec !== null ? `MP4 · ${formatDuration(result.durationSec)}` : 'MP4'}
              </p>
              <a
                href={videoDownloadApi.fileUrl(result.downloadToken)}
                download
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover active:bg-primary-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
              >
                <Download className="size-4" aria-hidden />
                Baixar vídeo
              </a>
              <p className="mt-2 text-xs text-muted">O arquivo será salvo no seu dispositivo.</p>
              <a
                href={result.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Abrir publicação original
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </div>
          <div className="mt-4 border-t border-line pt-4 text-xs text-muted">
            Não conseguiu baixar?{' '}
            <button
              type="button"
              onClick={() => search(url)}
              disabled={resolve.isPending}
              className="font-semibold text-primary hover:underline disabled:opacity-60"
            >
              Tentar novamente
            </button>
          </div>
        </Card>
      ) : (
        <>
          <section>
            <h2 className="text-base font-semibold text-ink">Plataformas disponíveis</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PLATFORMS.map((platform) => {
                const comingSoon = COMING_SOON.has(platform)
                return (
                  <div
                    key={platform}
                    className="relative flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-line px-3 py-3"
                  >
                    <PlatformIcon
                      platform={platform}
                      className={`size-5 shrink-0 ${comingSoon ? 'opacity-40 grayscale' : ''}`}
                    />
                    <span className={`truncate text-sm font-medium ${comingSoon ? 'text-muted' : 'text-ink'}`}>
                      {VIDEO_PLATFORM_LABELS[platform]}
                    </span>
                    {comingSoon ? (
                      <span className="absolute -top-2 right-2 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase leading-none text-muted">
                        Em breve
                      </span>
                    ) : null}
                  </div>
                )
              })}
            </div>
            <p className="mt-3 text-xs text-muted">A disponibilidade pode variar conforme o link.</p>
          </section>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink">Como funciona</h2>
            <ol className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-3">
              {STEPS.map((step, index) => {
                const Icon = step.icon
                return (
                  <li key={step.title} className="flex flex-1 items-start gap-3">
                    {index > 0 ? (
                      <ChevronRight className="hidden size-4 shrink-0 self-center text-muted lg:block" aria-hidden />
                    ) : null}
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-hover text-xs font-bold text-ink">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                          <Icon className="size-4 text-primary" aria-hidden />
                          {step.title}
                        </p>
                        <p className="mt-1 text-xs text-muted">{step.description}</p>
                      </div>
                  </li>
                )
              })}
            </ol>
          </Card>
        </>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Info className="size-3.5" aria-hidden />
        Use vídeos próprios ou com autorização.
      </p>
    </div>
  )
}
