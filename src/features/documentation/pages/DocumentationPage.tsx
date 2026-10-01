import { useState } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import { DOC_ARTICLES, DOC_CATEGORIES, articlesByCategory } from '../catalog.ts'

// ============================================================================
// Documentação — catálogo ESTÁTICO (sem API). Lista por categoria + leitura.
// ============================================================================

export default function DocumentationPage() {
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const article = DOC_ARTICLES.find((item) => item.slug === activeSlug) ?? null

  if (article) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <button
          type="button"
          onClick={() => setActiveSlug(null)}
          className="text-sm font-semibold text-primary hover:underline"
        >
          ← Voltar à documentação
        </button>
        <Card className="p-6">
          <h1 className="text-xl font-bold text-ink">{article.title}</h1>
          <p className="mt-1 text-sm text-muted">{article.summary}</p>
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-ink">
            {article.body.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <BookOpen className="size-6 text-primary" aria-hidden />
          Documentação
        </h1>
        <p className="mt-1 text-sm text-muted">Aprenda a usar a Vupia e tire dúvidas rápidas.</p>
      </div>

      {DOC_CATEGORIES.map((category) => {
        const articles = articlesByCategory(category.id)
        if (articles.length === 0) return null
        return (
          <section key={category.id} className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-ink">{category.title}</h2>
              <p className="text-xs text-muted">{category.description}</p>
            </div>
            <Card className="divide-y divide-line">
              {articles.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setActiveSlug(item.slug)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-hover"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                    <p className="truncate text-xs text-muted">{item.summary}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </button>
              ))}
            </Card>
          </section>
        )
      })}
    </div>
  )
}
