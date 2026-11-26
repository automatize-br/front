import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import WatermarkPanel from '../../watermark/components/WatermarkPanel.tsx'
import { templateApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import { TEMPLATE_VARIABLES } from '../../../types/message.ts'
import type { IMessageTemplate } from '../../../types/message.ts'

// ============================================================================
// Templates de Mensagem — referência vídeo f_016: editor à esquerda (nome,
// marketplace, chips de variáveis, conteúdo, toggle IA) e lista à direita.
// A lista reúne os templates PADRÃO da plataforma (visíveis a todos, imutáveis),
// os PÚBLICOS da comunidade e os PRIVADOS do usuário. Só o dono edita/exclui/
// publica; qualquer um pode duplicar (a cópia nasce privada e sua).
// ============================================================================

const EMPTY_FORM = { name: '', marketplace: '' as Marketplace | '', content: '', useAi: false }

function MessagesTab() {
  const queryClient = useQueryClient()
  const contentRef = useRef<HTMLTextAreaElement>(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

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
  }

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        content: form.content,
        marketplace: form.marketplace || null,
        useAi: form.useAi,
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
    setForm({
      name: template.name,
      marketplace: template.marketplace ?? '',
      content: template.content,
      useAi: template.useAi,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Editor */}
        <Card className="min-w-0 p-6">
          <h2 className="text-sm font-bold text-ink">{editingId ? 'Editar Template' : 'Novo Template'}</h2>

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
              <Select
                id="template-marketplace"
                className="w-full"
                value={form.marketplace}
                onChange={(value) => setForm((current) => ({ ...current, marketplace: value as Marketplace | '' }))}
                options={[
                  { value: '', label: 'Genérico (todos)' },
                  ...MARKETPLACES.map((marketplace) => ({ value: marketplace, label: MARKETPLACE_LABELS[marketplace] })),
                ]}
              />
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

            <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="template-content">
              Conteúdo do Template
            </label>
            <textarea
                id="template-content"
                ref={contentRef}
                rows={9}
                placeholder={'Escreva seu template aqui... ex.: 🔥 {{product.name}}\nDe {{product.originalPrice}} Por {{product.currentPrice}}'}
                className="w-full rounded-lg border border-line-strong bg-surface p-3 font-mono text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={form.content}
                onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))}
              />
            <p className="mt-1.5 text-xs text-muted">
              Dica: use <code className="rounded bg-canvas px-1">{'{{custom.nome}}'}</code> para valores/textos que você
              preenche na hora do envio (ex.: <code className="rounded bg-canvas px-1">{'{{custom.precoDe}}'}</code>).
            </p>

            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <Toggle
                checked={form.useAi}
                onChange={(checked) => setForm((current) => ({ ...current, useAi: checked }))}
                label="Aprimorar a mensagem automaticamente"
              />
              Aprimorar automaticamente
            </label>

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
        <Card className="min-w-0 p-6">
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

export default function TemplatesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<'mensagens' | 'marca-dagua'>(() =>
    searchParams.get('aba') === 'marca-dagua' ? 'marca-dagua' : 'mensagens',
  )

  function changeTab(next: string) {
    const value = next === 'marca-dagua' ? 'marca-dagua' : 'mensagens'
    setTab(value)
    if (value === 'marca-dagua') setSearchParams({ aba: 'marca-dagua' })
    else setSearchParams({})
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Templates</h1>
        <p className="mt-1 text-sm text-muted">Personalize suas mensagens e a identidade visual das suas ofertas.</p>
      </div>

      <Tabs
        tabs={[
          { id: 'mensagens', label: 'Mensagens' },
          { id: 'marca-dagua', label: "Marca d'água" },
        ]}
        active={tab}
        onChange={changeTab}
      />

      {tab === 'marca-dagua' ? <WatermarkPanel /> : <MessagesTab />}
    </div>
  )
}
