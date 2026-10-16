import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Eye, Mail, Search, Send } from 'lucide-react'
import { toast } from 'sonner'
import Card from '../../../components/ui/Card.tsx'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IEmailTemplate } from '../../../types/admin.ts'

// ============================================================================
// Admin — enviar QUALQUER e-mail (template do catálogo) para QUALQUER usuário.
// Escolhe o template, o destinatário (e-mail ou busca de usuário) e preenche as
// variáveis do template. Pré-visualiza e envia.
// ============================================================================

export default function AdminSendEmailPage() {
  const [templateKey, setTemplateKey] = useState('')
  const [to, setTo] = useState('')
  const [vars, setVars] = useState<Record<string, string>>({})
  const [userSearch, setUserSearch] = useState('')
  const [appendText, setAppendText] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)

  const { data: templates } = useQuery({ queryKey: ['admin', 'email-templates'], queryFn: adminApi.listEmailTemplates })
  const selected: IEmailTemplate | null = templates?.find((template) => template.key === templateKey) ?? null

  const { data: users } = useQuery({
    queryKey: ['admin', 'users-search', userSearch],
    queryFn: () => adminApi.listUsers({ search: userSearch.trim(), limit: 6 }),
    enabled: userSearch.trim().length >= 2,
  })

  function withAppendText(html: string): string {
    const extra = appendText.trim()
    if (!extra) return html
    const safe = extra.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
    const block = `<div style="max-width:560px;margin:16px auto 0;padding:16px 24px;background:#fff;border:1px solid #efe4e2;border-radius:12px;color:#241B23;font-size:15px;line-height:24px;">${safe}</div>`
    return html.includes('</body>') ? html.replace('</body>', `${block}</body>`) : html + block
  }

  const preview = useMutation({
    mutationFn: () => adminApi.previewEmail(templateKey, vars, to.trim() || undefined),
    onSuccess: (data) => setPreviewHtml(withAppendText(data.html)),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const send = useMutation({
    mutationFn: () =>
      adminApi.sendTemplatedEmail({
        to: to.trim(),
        templateKey,
        variables: vars,
        ...(appendText.trim() ? { appendText } : {}),
      }),
    onSuccess: (result) => {
      if (result.success) toast.success('E-mail enviado!')
      else toast.error(result.message)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const templateOptions = [
    { value: '', label: 'Selecione um template…' },
    ...(templates ?? []).map((template) => ({ value: template.key, label: `${template.subject} — ${template.key}` })),
  ]

  const canSend = Boolean(templateKey && to.trim() && !send.isPending)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink">Enviar e-mail</h1>
        <p className="mt-1 text-sm text-muted">
          Envie qualquer e-mail do catálogo para um usuário — ex.: reenviar o e-mail de mudança de senha manualmente.
        </p>
      </div>

      <Card className="space-y-4 p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted">Template</label>
          <Select
            aria-label="Template"
            className="h-11"
            value={templateKey}
            onChange={(event) => {
              setTemplateKey(event.target.value)
              setVars({})
              setPreviewHtml(null)
            }}
            options={templateOptions}
          />
        </div>

        <div>
          <InputField
            label="Destinatário (e-mail)"
            placeholder="usuario@exemplo.com"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            icon={<Mail className="size-4" aria-hidden />}
          />
          <div className="mt-2">
            <InputField
              placeholder="Buscar usuário por e-mail ou nome (opcional)…"
              value={userSearch}
              onChange={(event) => setUserSearch(event.target.value)}
              icon={<Search className="size-4" aria-hidden />}
            />
            {userSearch.trim().length >= 2 && users && users.items.length > 0 && (
              <ul className="mt-1 divide-y divide-line rounded-lg border border-line">
                {users.items.slice(0, 6).map((user) => (
                  <li key={user.userId}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-hover"
                      onClick={() => {
                        setTo(user.email)
                        setUserSearch('')
                      }}
                    >
                      <span className="truncate text-ink">{user.email}</span>
                      <span className="text-xs text-muted">{user.level}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {selected && selected.vars.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-muted">Variáveis do template</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {selected.vars.map((variable) => {
                // Variáveis do sistema (nome, e-mail, link de acesso, datas…) são
                // resolvidas AUTOMATICAMENTE no envio — não exigimos do admin.
                const auto = selected.autoVars?.includes(variable) ?? false
                return (
                  <InputField
                    key={variable}
                    label={auto ? `${variable} (automático)` : variable}
                    {...(auto ? { placeholder: 'Preenchido automaticamente', disabled: true } : {})}
                    value={vars[variable] ?? ''}
                    onChange={(event) => setVars((current) => ({ ...current, [variable]: event.target.value }))}
                  />
                )
              })}
            </div>
            {(selected.autoVars?.length ?? 0) > 0 && (
              <p className="mt-2 text-xs text-muted">
                As variáveis <b>automático</b> são preenchidas pelo sistema no envio (horário de Brasília) — não
                precisa digitá-las.
              </p>
            )}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-muted">Texto adicional (opcional)</label>
          <textarea
            className="h-24 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
            placeholder="Aparece após o conteúdo padrão do e-mail."
            value={appendText}
            onChange={(event) => setAppendText(event.target.value)}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button
            variant="outline"
            disabled={!templateKey || preview.isPending}
            loading={preview.isPending}
            onClick={() => preview.mutate()}
          >
            <Eye className="size-4" aria-hidden />
            Pré-visualizar
          </Button>
          <Button disabled={!canSend} loading={send.isPending} onClick={() => send.mutate()}>
            <Send className="size-4" aria-hidden />
            Enviar
          </Button>
        </div>
      </Card>

      {previewHtml !== null && (
        <Card className="overflow-hidden">
          <div className="border-b border-line bg-canvas/60 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Pré-visualização
          </div>
          <iframe title="Pré-visualização do e-mail" srcDoc={previewHtml} className="h-[560px] w-full bg-white" sandbox="" />
        </Card>
      )}
    </div>
  )
}
