import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, ExternalLink, Play, Search } from 'lucide-react'

import Button from '../../../components/ui/Button.tsx'
import { ML_GUIDE_URL } from '../../../constants/guides.ts'

interface Step {
  title: string
  links?: { label: string; url?: string }[]
}

interface Lesson {
  id: number
  title: string
  seconds: number
  youtubeId: string
  description: string
  steps?: Step[]
}

interface Module {
  title: string
  highlight?: boolean
  lessons: Lesson[]
}

const modules: Module[] = [
  {
    title: 'Primeiros passos na Vupia',
    lessons: [
      { id: 1, title: 'Primeiros Passos na Vupia', seconds: 119, youtubeId: 'B08nPTRKBzI', description: 'Conheça a plataforma, o menu e prepare sua operação para começar.' },
      { id: 2, title: 'Como conectar o WhatsApp', seconds: 96, youtubeId: 'WXPE5L03sJE', description: 'Conecte seu WhatsApp à Vupia e traga seus grupos para enviar ofertas.' },
      { id: 3, title: 'Como criar templates de mensagens', seconds: 338, youtubeId: 'Pl9kGd_Cr-k', description: 'Crie templates para padronizar e agilizar suas divulgações.' },
    ],
  },
  {
    title: 'Shopee',
    highlight: true,
    lessons: [
      {
        id: 4,
        title: 'Como se cadastrar no programa de afiliados da Shopee',
        seconds: 96,
        youtubeId: 'YO7i7DFgcsg',
        description: 'Crie sua conta no programa de afiliados da Shopee.',
        steps: [
          {
            title: 'Acesse o Portal de Afiliados da Shopee e faça o cadastro.',
            links: [{ label: 'affiliate.shopee.com.br', url: 'https://affiliate.shopee.com.br/' }],
          },
        ],
      },
      { id: 5, title: 'Como inserir a API da Shopee', seconds: 139, youtubeId: '7uSc0GLzMB0', description: 'Cadastre a API da Shopee na Vupia para buscar ofertas e gerar links com a sua comissão.' },
      { id: 6, title: 'Ofertas da Loja', seconds: 218, youtubeId: '0zNSPeRsWO0', description: 'Veja as ofertas da loja e envie para os seus grupos.' },
      { id: 7, title: 'Explorar ofertas', seconds: 94, youtubeId: 'gcu_7OzfJBI', description: 'Busque ofertas por termo ou categoria e salve as que quiser divulgar.' },
      { id: 8, title: 'Como fazer uma automação', seconds: 114, youtubeId: 'Gm19VjFzb8g', description: 'Monte sua automação e coloque suas ofertas para rodar.' },
      { id: 9, title: 'Ofertas automáticas', seconds: 187, youtubeId: 'FTuJioDKkWE', description: 'Configure o envio automático de ofertas para os seus grupos.' },
      { id: 10, title: 'Como cadastrar cupons', seconds: 114, youtubeId: 'ns6o9JwCBnI', description: 'Cadastre cupons e envie junto com as ofertas ou sozinhos.' },
    ],
  },
  {
    title: 'Integrações',
    lessons: [
      {
        id: 11,
        title: 'Como instalar a extensão do Mercado Livre',
        seconds: 248,
        // Vídeo oficial da extensão (substituiu o tutorial antigo de integração).
        youtubeId: 'q3cbIxkaaVo',
        description:
          'Instale a extensão da Vupia, entre com a sua conta e conecte suas ofertas do Mercado Livre à plataforma.',
        steps: [
          {
            title: 'Instale a extensão e entre com a sua conta Vupia.',
            links: [{ label: 'instalar-extensao.html', url: '/instalar-extensao.html' }],
          },
          {
            title: 'Acesse o Portal de Afiliados do Mercado Livre e faça login.',
            links: [
              {
                label: 'mercadolivre.com.br/l/afiliados-home',
                url: 'https://www.mercadolivre.com.br/l/afiliados-home?isSparkleRedirect=true#variant_sparkle/mlb-afiliados=268300&origin=sparkle',
              },
            ],
          },
          {
            title: 'Siga o guia completo: das chaves da API até a oferta automática.',
            links: [{ label: 'guia-mercado-livre.html', url: ML_GUIDE_URL }],
          },
        ],
      },
      {
        id: 12,
        title: 'Como fazer integração com a Amazon',
        seconds: 274,
        youtubeId: 'wCcPMBWKKXk',
        description: 'Conecte suas ofertas da Amazon à Vupia.',
        steps: [
          {
            title: 'Acesse o Portal de Afiliados da Amazon e faça login.',
            links: [{ label: 'affiliate-program.amazon.com', url: 'https://affiliate-program.amazon.com/' }],
          },
        ],
      },
      {
        id: 13,
        title: 'Como fazer integração com o AliExpress',
        seconds: 335,
        youtubeId: 'CzPsEGw3UhE',
        description: 'Conecte suas ofertas do AliExpress à Vupia.',
        steps: [
          {
            title: 'Acesse o Portal de Afiliados do AliExpress e faça login.',
            links: [{ label: 'portals.aliexpress.com', url: 'https://portals.aliexpress.com/' }],
          },
        ],
      },
    ],
  },
  {
    title: 'Ferramentas',
    lessons: [
      { id: 14, title: 'Converter links', seconds: 90, youtubeId: '7rfMFrQv8M4', description: 'Transforme links de produtos em links de afiliado com a sua comissão.' },
      { id: 15, title: 'Encurtar links', seconds: 52, youtubeId: 'EDeYYUHgbF8', description: 'Crie links curtos para divulgar as suas ofertas.' },
    ],
  },
]

const lessons = modules.flatMap((module) => module.lessons)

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
  const activeModule = modules.find((module) => module.lessons.some((lesson) => lesson.id === active.id))

  const remaining = useMemo(
    () => lessons.filter((lesson) => !completed.has(lesson.id)).reduce((total, lesson) => total + lesson.seconds, 0),
    [completed],
  )
  const filteredModules = useMemo(() => {
    const search = query.trim().toLowerCase()
    return modules
      .map((module, moduleIndex) => ({
        ...module,
        moduleIndex,
        lessons: module.lessons.filter((lesson) => lesson.title.toLowerCase().includes(search)),
      }))
      .filter((module) => module.lessons.length > 0)
  }, [query])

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
    <div>
      <header>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">Aulas</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">Aprenda a usar a Vupia passo a passo.</p>
      </header>

      <div className="grid gap-5 pt-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
            <iframe
              key={active.id}
              title={active.title}
              className="block aspect-video w-full border-0 bg-black"
              src={`https://www.youtube-nocookie.com/embed/${active.youtubeId}?rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>

          <div className="min-w-0">
            <p className="mt-5 text-xs font-bold uppercase tracking-wide text-primary">
              {activeModule ? `${activeModule.title} · ` : ''}Aula {String(active.id).padStart(2, '0')} · {clock(active.seconds)} min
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

          <ul className="mt-4 min-h-0 flex-1 overflow-y-auto">
            {filteredModules.map((module, filteredIndex) => (
              <li key={module.title}>
                <div
                  className={`flex items-center justify-between gap-2 px-3.5 ${
                    filteredIndex === 0 ? '' : 'mt-4'
                  } mb-1.5`}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">
                    Módulo {module.moduleIndex + 1} · {module.title}
                  </span>
                  {module.highlight ? (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                      Destaque
                    </span>
                  ) : null}
                </div>
                <ul className="space-y-2">
                  {module.lessons.map((lesson) => {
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
                          <span className="shrink-0 text-[13px] tabular-nums text-muted">{clock(lesson.seconds)} min</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
            {filteredModules.length === 0 && (
              <li className="px-3.5 py-4 text-[15px] text-muted">Nenhuma aula encontrada.</li>
            )}
          </ul>
        </aside>
      </div>
    </div>
  )
}
