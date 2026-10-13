import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, ExternalLink, Play, Search } from 'lucide-react'

import Button from '../../../components/ui/Button.tsx'

// ============================================================================
// Tutoriais — videoaulas reais (HostVSL e YouTube) organizadas em playlist com progresso.
// Port do mock: FRONTEND-MOCK/src/features/platform/tutorials-page.tsx
// ============================================================================

interface Step {
  title: string
  links?: { label: string; url?: string }[]
}

interface Lesson {
  id: number
  title: string
  duration: string
  seconds: number
  description: string
  steps?: Step[]
}

interface HostvslPlayer {
  playerId: string
  dataVideo: string
}

const lessons: Lesson[] = [
  { id: 1, title: 'Primeiros Passos na VUPIA', duration: '2:14 min', seconds: 134, description: 'Conheça a VUPIA e prepare sua operação para começar.' },
  {
    id: 2,
    title: 'Como Fazer Integração com a Shopee',
    duration: '5:35 min',
    seconds: 335,
    description: 'Conecte suas ofertas da Shopee à Vupia em dois passos simples.',
    steps: [
      {
        title: 'Acesse o Portal de Afiliados da Shopee e faça login.',
        links: [{ label: 'affiliate.shopee.com.br', url: 'https://affiliate.shopee.com.br/' }],
      },
      {
        title: 'Copie a URL de qualquer oferta e adicione na VUPIA.',
        links: [{ label: 'Ex.: https://s.shopee.com.br/4qGETxLFrC' }],
      },
    ],
  },
  {
    id: 3,
    title: 'Como Fazer Integração com o Mercado Livre',
    duration: '5:15 min',
    seconds: 315,
    description: 'Conecte suas ofertas do Mercado Livre à Vupia.',
    steps: [
      {
        title: 'Acesse o Portal de Afiliados do Mercado Livre e faça login.',
        links: [
          {
            label: 'mercadolivre.com.br/l/afiliados-home',
            url: 'https://www.mercadolivre.com.br/l/afiliados-home?isSparkleRedirect=true#variant_sparkle/mlb-afiliados=268300&origin=sparkle',
          },
        ],
      },
    ],
  },
  {
    id: 4,
    title: 'Como Fazer Integração com a Amazon',
    duration: '4:34 min',
    seconds: 274,
    description: 'Conecte suas ofertas da Amazon à Vupia.',
    steps: [
      {
        title: 'Acesse o Portal de Afiliados da Amazon e faça login.',
        links: [{ label: 'affiliate-program.amazon.com', url: 'https://affiliate-program.amazon.com/' }],
      },
    ],
  },
  {
    id: 5,
    title: 'Como Fazer Integração com o AliExpress',
    duration: '5:35 min',
    seconds: 335,
    description: 'Conecte suas ofertas do AliExpress à Vupia.',
    steps: [
      {
        title: 'Acesse o Portal de Afiliados do AliExpress e faça login.',
        links: [{ label: 'portals.aliexpress.com', url: 'https://portals.aliexpress.com/' }],
      },
    ],
  },
  { id: 6, title: 'Como Criar Sua Primeira Automação', duration: '6:22 min', seconds: 382, description: 'Monte sua primeira automação e coloque suas ofertas para rodar.' },
  { id: 7, title: 'Como Criar Templates', duration: '4:17 min', seconds: 257, description: 'Crie templates para padronizar e agilizar suas divulgações.' },
]

const hostvslPlayers: Partial<Record<number, HostvslPlayer>> = {
  1: {
    playerId: 'vid-0ad73c8a-3916-4d64-a7f3-27104444d726',
    dataVideo:
      'https://prod-hostvsl.b-cdn.net/bf740540-7398-4153-9db7-a41a6866c02d/0ad73c8a-3916-4d64-a7f3-27104444d726/videoInformations.js?VIDEO_ORIGIN=ORIGINAL',
  },
  6: {
    playerId: 'vid-aafb1dc5-2f18-4251-bfb4-30ce96f2f41e',
    dataVideo:
      'https://prod-hostvsl.b-cdn.net/bf740540-7398-4153-9db7-a41a6866c02d/aafb1dc5-2f18-4251-bfb4-30ce96f2f41e/videoInformations.js?VIDEO_ORIGIN=ORIGINAL',
  },
  7: {
    playerId: 'vid-660a98fb-f991-4376-bbda-38a05b41f6bd',
    dataVideo:
      'https://prod-hostvsl.b-cdn.net/bf740540-7398-4153-9db7-a41a6866c02d/660a98fb-f991-4376-bbda-38a05b41f6bd/videoInformations.js?VIDEO_ORIGIN=ORIGINAL',
  },
}

const youtubeVideos: Partial<Record<number, string>> = { 2: 'o44z5AsUSBU', 3: 'xN6-hU1_Zt8', 4: 'wCcPMBWKKXk', 5: 'CzPsEGw3UhE' }

function hostvslDoc(player: HostvslPlayer) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000}hostvsl-player{display:block;width:100%;height:100%}</style></head><body><hostvsl-player id="${player.playerId}" data-video="${player.dataVideo}"></hostvsl-player><script async src="https://script-prod.b-cdn.net/V0.700/hostvsl-player.js"></script></body></html>`
}

function clock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function TutorialsPage() {
  const [activeId, setActiveId] = useState(1)
  const [completed, setCompleted] = useState<Set<number>>(new Set())
  const [query, setQuery] = useState('')

  const active = lessons.find((lesson) => lesson.id === activeId) ?? lessons[0]
  const activePlayer = active ? hostvslPlayers[active.id] : undefined
  const activeYoutube = active ? youtubeVideos[active.id] : undefined

  const remaining = useMemo(
    () => lessons.filter((lesson) => !completed.has(lesson.id)).reduce((total, lesson) => total + lesson.seconds, 0),
    [completed],
  )
  const filtered = useMemo(
    () => lessons.filter((lesson) => lesson.title.toLowerCase().includes(query.trim().toLowerCase())),
    [query],
  )

  const progressPercent = Math.round((completed.size / lessons.length) * 100)

  if (!active) return null

  function toggleComplete(lessonId: number) {
    setCompleted((prev) => {
      const next = new Set(prev)
      if (next.has(lessonId)) {
        next.delete(lessonId)
        toast.success('Aula marcada como não concluída')
      } else {
        next.add(lessonId)
        toast.success('Aula marcada como concluída!')
      }
      return next
    })
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="px-1 pt-6 sm:px-3 sm:pt-7">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">Tutoriais</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">Aprenda a usar a Vupia passo a passo.</p>
      </header>

      <div className="grid gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Player */}
        <section className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
            {activeYoutube ? (
              <iframe
                key={active.id}
                title={active.title}
                className="block aspect-video w-full border-0 bg-black"
                src={`https://www.youtube-nocookie.com/embed/${activeYoutube}?rel=0`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : activePlayer ? (
              <iframe
                key={active.id}
                title={active.title}
                className="block aspect-video w-full border-0 bg-black"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
                srcDoc={hostvslDoc(activePlayer)}
              />
            ) : (
              <div className="relative aspect-video bg-plum">
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-primary text-white shadow-lg sm:h-[76px] sm:w-[76px]">
                    <Play className="h-7 w-7 fill-current sm:h-8 sm:w-8" />
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Detalhes da aula ativa */}
          <div className="min-w-0">
            <p className="mt-5 text-xs font-bold uppercase tracking-wide text-primary">
              Aula {String(active.id).padStart(2, '0')} · {active.duration}
            </p>
            <h2 className="mt-1.5 text-xl font-bold text-ink sm:text-2xl">{active.title}</h2>
            <p className="mt-1.5 text-sm text-muted">{active.description}</p>

            {active.steps && (
              <div className="mt-4 space-y-2">
                {active.steps.map((step, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <p className="min-w-0 text-[13px] font-semibold leading-6 text-ink">
                      {step.title}
                      {step.links?.map((link) =>
                        link.url ? (
                          <a
                            key={link.label}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1.5 inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                          >
                            {link.label}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span key={link.label} className="ml-1.5 break-all font-mono text-[12px] font-medium text-muted">
                            {link.label}
                          </span>
                        ),
                      )}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6">
              <Button onClick={() => toggleComplete(active.id)} variant={completed.has(active.id) ? 'outline' : 'primary'}>
                {completed.has(active.id) ? (
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="size-4" /> Concluída — desmarcar
                  </span>
                ) : (
                  'Marcar como concluída'
                )}
              </Button>
            </div>
          </div>
        </section>

        {/* Playlist */}
        <aside className="flex min-w-0 flex-col rounded-lg border border-line bg-surface p-4 sm:p-5 lg:h-0 lg:min-h-full">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-base font-bold text-ink">
              {completed.size} de {lessons.length} aulas
            </p>
            <p className="text-base font-bold text-primary">{progressPercent}%</p>
          </div>
          <div className="mt-2.5 h-2 w-full rounded-full bg-hover">
            <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted">{clock(remaining)} restantes</p>

          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar aula..."
              className="h-11 w-full rounded-xl border border-line bg-canvas pl-11 pr-3 text-[15px] text-ink outline-none placeholder:text-muted focus:border-primary/60"
            />
          </div>

          <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
            {filtered.map((lesson) => {
              const isActive = lesson.id === active.id
              const done = completed.has(lesson.id)
              return (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(lesson.id)}
                    className={`flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition ${
                      isActive ? 'bg-hover shadow-[inset_2px_0_0_0_var(--color-primary)]' : 'hover:bg-hover'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-6 w-6 shrink-0 text-primary" />
                    ) : (
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${
                          isActive ? 'border-primary' : 'border-line-strong'
                        }`}
                      >
                        <Play className={`h-3.5 w-3.5 fill-current ${isActive ? 'text-primary' : 'text-muted'}`} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-[15px] font-semibold leading-6 text-ink">
                      <span className="text-muted">{String(lesson.id).padStart(2, '0')}</span> {lesson.title}
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-muted">{lesson.duration}</span>
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 && <li className="px-3.5 py-4 text-[15px] text-muted">Nenhuma aula encontrada.</li>}
          </ul>
        </aside>
      </div>
    </div>
  )
}
