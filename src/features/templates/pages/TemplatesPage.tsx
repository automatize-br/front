import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Copy, Globe, Lock, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { templateApi } from '../../../services/messageApi.ts'
import { aiApi } from '../../../services/aiApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import { TEMPLATE_VARIABLES } from '../../../types/message.ts'
import type { IMessageTemplate } from '../../../types/message.ts'
import type { ITemplateImproveResult } from '../../../types/ai.ts'

// ============================================================================
// Templates de Mensagem — referência vídeo f_016: editor à esquerda (nome,
// marketplace, chips de variáveis, conteúdo, toggle IA) e lista à direita.
// A lista reúne os templates PADRÃO da plataforma (visíveis a todos, imutáveis),
// os PÚBLICOS da comunidade e os PRIVADOS do usuário. Só o dono edita/exclui/
// publica; qualquer um pode duplicar (a cópia nasce privada e sua).
// ============================================================================

const EMPTY_FORM = { name: '', marketplace: '' as Marketplace | '', content: '', useAi: false, isPublic: false }

export default function TemplatesPage() {
  const queryClient = useQueryClient()
  const contentRef = useRef<HTMLTextAreaElement>(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<ITemplateImproveResult | null>(null)

  const { data: templates, isLoading } = useQuery({
    queryKey: ['templates'],
    queryFn: templateApi.getAll,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['templates'] })
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM })
    setEditingId(null)
    setSuggestion(null)
  }

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        content: form.content,
        marketplace: form.marketplace || null,
        useAi: form.useAi,
        isPublic: form.isPublic,
      }
      return editingId ? templateApi.update(editingId, payload) : templateApi.create(payload)
    },
    onSuccess: () => {
      invalidate()
      resetForm()
      toast.success(editingId ? 'Template atualizado!' : 'Template criado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // Publicar/ocultar um template PRÓPRIO para a comunidade
  const setVisibility = useMutation({
    mutationFn: ({ id, isPublic }: { id: string; isPublic: boolean }) => templateApi.setVisibility(id, isPublic),
    onSuccess: (template) => {
      invalidate()
      toast.success(template.isPublic ? 'Template liberado para a comunidade!' : 'Template agora é privado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => templateApi.update(id, { active }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const duplicate = useMutation({
    mutationFn: (id: string) => templateApi.duplicate(id),
    onSuccess: () => {
      invalidate()
      toast.success('Template duplicado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => templateApi.remove(id),
    onSuccess: () => {
      setDeletingId(null)
      invalidate()
      toast.success('Template excluído.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const improve = useMutation({
    mutationFn: () => {
      if (!editingId) throw new Error('Salve o template antes de usar a IA')
      // Envia o texto ATUAL do editor (pode ter edições não salvas) — a
      // sugestão parte do que o usuário está vendo, não do salvo antigo
      return aiApi.improveTemplate(editingId, form.content)
    },
    onSuccess: (result) => {
      setSuggestion(result)
      toast.success(`Sugestão pronta (${result.provider}/${result.model}) — revise e aplique.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // Insere o token da variável na posição do cursor
  function insertVariable(token: string) {
    const textarea = contentRef.current
    if (!textarea) {
      setForm((current) => ({ ...current, content: current.content + token }))
      return
    }
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const next = form.content.slice(0, start) + token + form.content.slice(end)
    setForm((current) => ({ ...current, content: next }))
    requestAnimationFrame(() => {
      textarea.focus()
      textarea.setSelectionRange(start + token.length, start + token.length)
    })
  }

  function startEdit(template: IMessageTemplate) {
    setEditingId(template.templateId)
    setSuggestion(null)
    setForm({
      name: template.name,
      marketplace: template.marketplace ?? '',
      content: template.content,
      useAi: template.useAi,
      isPublic: template.isPublic,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Templates de Mensagem</h1>
        <p className="mt-1 text-sm text-muted">
          Monte suas mensagens com variáveis tipadas e condicionais. O conteúdo é validado no servidor antes de salvar.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Editor */}
        <Card className="p-6">
          <h2 className="text-sm font-bold text-ink">{editingId ? 'Editar Template' : 'Novo Template'}</h2>

          <div className="mt-3 flex items-start gap-2 rounded-lg bg-info px-3.5 py-2.5 text-xs text-ink">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              <strong>Utilizar IA para melhorar a mensagem</strong> — quando ativa, a IA reescreve este conteúdo no
              disparo automático. Você também pode pedir uma sugestão com o botão “Melhorar com IA” abaixo.
            </p>
          </div>

          <div className="mt-4 space-y-4">
            <InputField
              label="Nome do Template"
              placeholder="Ex.: Promoção Relâmpago"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />

            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="template-marketplace">
                Marketplace <span className="text-xs italic text-muted">(opcional)</span>
              </label>
              <select
                id="template-marketplace"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={form.marketplace}
                onChange={(event) => setForm((current) => ({ ...current, marketplace: event.target.value as Marketplace | '' }))}
              >
                <option value="">Genérico (todos)</option>
                {MARKETPLACES.map((marketplace) => (
                  <option key={marketplace} value={marketplace}>
                    {MARKETPLACE_LABELS[marketplace]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium text-ink">Variáveis Disponíveis</p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_VARIABLES.map((variable) => (
                  <button
                    key={variable.name}
                    type="button"
                    onClick={() => insertVariable(variable.token)}
                    className="rounded-full border border-primary/40 bg-info px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                    title={`Inserir ${variable.token}`}
                  >
                    + {variable.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => insertVariable('{{#if product.coupon}}🎟️ Cupom: {{product.coupon}}{{/if}}')}
                  className="rounded-full border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:bg-hover"
                  title="Condicional {Se/Senão}"
                >
                  + Condicional {'{Se/Senão}'}
                </button>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2">
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="template-content">
                Conteúdo do Template
              </label>
              <Button
                variant="outline"
                loading={improve.isPending}
                disabled={!editingId || improve.isPending}
                title={
                  editingId
                    ? 'Pedir uma sugestão de melhoria para o conteúdo salvo'
                    : 'Salve o template antes de usar a IA'
                }
                onClick={() => improve.mutate()}
              >
                <Sparkles className="mr-1.5 size-4" aria-hidden />
                Melhorar com IA
              </Button>
            </div>
            <textarea
                id="template-content"
                ref={contentRef}
                rows={9}
                placeholder="Escreva seu template aqui... ex.: 🔥 {{product.name}}\nDe {{product.originalPrice}} Por {{product.currentPrice}}"
                className="w-full rounded-lg border border-line-strong bg-surface p-3 font-mono text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={form.content}
                onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
              />
            <p className="mt-1.5 text-xs text-muted">
              Dica: use <code className="rounded bg-canvas px-1">{'{{custom.nome}}'}</code> para valores/textos que você
              preenche na hora do envio (ex.: <code className="rounded bg-canvas px-1">{'{{custom.precoDe}}'}</code>).
            </p>

            {suggestion && (
              <div className="rounded-lg border border-primary/40 bg-info/10 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink">
                    Sugestão da IA <span className="font-normal text-muted">({suggestion.provider} · {suggestion.model})</span>
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="md"
                      onClick={() => {
                        setForm((current) => ({ ...current, content: suggestion.improved }))
                        setSuggestion(null)
                        toast.success('Sugestão aplicada — revise e salve.')
                      }}
                    >
                      Aplicar
                    </Button>
                    <Button variant="ghost" onClick={() => setSuggestion(null)}>
                      Descartar
                    </Button>
                  </div>
                </div>
                <textarea
                  readOnly
                  rows={6}
                  value={suggestion.improved}
                  className="w-full rounded-lg border border-line-strong bg-surface p-3 font-mono text-xs text-ink"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <Toggle
                  checked={form.useAi}
                  onChange={(checked) => setForm((current) => ({ ...current, useAi: checked }))}
                  label="Utilizar IA para melhorar a mensagem"
                />
                Utilizar IA
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <Toggle
                  checked={form.isPublic}
                  onChange={(checked) => setForm((current) => ({ ...current, isPublic: checked }))}
                  label="Liberar para a comunidade"
                />
                <span className="flex items-center gap-1">
                  {form.isPublic ? <Globe className="size-3.5 text-success" aria-hidden /> : <Lock className="size-3.5 text-muted" aria-hidden />}
                  Tornar público
                </span>
              </label>
            </div>

            <p className="text-xs text-muted">
              Templates públicos ficam visíveis para todos os usuários (que podem duplicar), mas só você edita, exclui
              ou deixa privado de novo.
            </p>

            <div className="flex items-center justify-end gap-2">
              {editingId && (
                <Button variant="ghost" onClick={resetForm}>
                  Cancelar
                </Button>
              )}
              <Button loading={save.isPending} onClick={() => save.mutate()}>
                <Plus className="size-4" aria-hidden />
                {editingId ? 'Salvar Alterações' : 'Salvar Template'}
              </Button>
            </div>
          </div>
        </Card>

        {/* Lista */}
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-ink">Templates</h2>
            <p className="text-xs text-muted">padrão + seus + comunidade</p>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              <div className="h-14 animate-pulse rounded bg-hover" />
              <div className="h-14 animate-pulse rounded bg-hover" />
            </div>
          ) : !templates || templates.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line py-10 text-center text-sm text-muted">
              Nenhum template disponível. Crie o primeiro no editor ao lado.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {templates.map((template) => (
                <li key={template.templateId} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      {template.name}
                      {template.marketplace && (
                        <Badge variant="info">{MARKETPLACE_LABELS[template.marketplace]}</Badge>
                      )}
                      {template.isSystem ? (
                        <Badge variant="success">padrão</Badge>
                      ) : template.isPublic ? (
                        <Badge variant="info">público</Badge>
                      ) : (
                        <Badge variant="neutral">privado</Badge>
                      )}
                      {template.useAi && <Badge variant="warning">IA</Badge>}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-muted" title={template.content}>
                      {template.content.replace(/\n/g, ' ⏎ ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {template.isOwner ? (
                      <>
                        <Toggle
                          checked={template.active}
                          disabled={toggleActive.isPending}
                          label={`Ativar ${template.name}`}
                          onChange={(active) => toggleActive.mutate({ id: template.templateId, active })}
                        />
                        <button
                          type="button"
                          className={`flex size-8 items-center justify-center rounded-lg hover:bg-hover ${template.isPublic ? 'text-success' : 'text-muted'}`}
                          aria-label={template.isPublic ? 'Tornar privado' : 'Liberar para a comunidade'}
                          title={template.isPublic ? 'Tornar privado' : 'Liberar para a comunidade'}
                          disabled={setVisibility.isPending}
                          onClick={() => setVisibility.mutate({ id: template.templateId, isPublic: !template.isPublic })}
                        >
                          {template.isPublic ? <Globe className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
                        </button>
                        <button
                          type="button"
                          className="flex size-8 items-center justify-center rounded-lg text-primary hover:bg-info"
                          aria-label="Editar"
                          onClick={() => startEdit(template)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-hover"
                          aria-label="Duplicar"
                          title="Duplicar"
                          onClick={() => duplicate.mutate(template.templateId)}
                        >
                          <Copy className="size-4" aria-hidden />
                        </button>
                        {deletingId === template.templateId ? (
                          <Button size="md" variant="danger" loading={remove.isPending} onClick={() => remove.mutate(template.templateId)}>
                            Confirmar
                          </Button>
                        ) : (
                          <button
                            type="button"
                            className="flex size-8 items-center justify-center rounded-lg text-danger hover:bg-danger/10"
                            aria-label="Excluir"
                            onClick={() => setDeletingId(template.templateId)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        )}
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        size="md"
                        loading={duplicate.isPending}
                        title="Duplicar para a minha conta"
                        onClick={() => duplicate.mutate(template.templateId)}
                      >
                        <Copy className="size-4" aria-hidden />
                        Duplicar
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
