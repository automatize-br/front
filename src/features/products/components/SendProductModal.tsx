import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Send, Zap } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { messageApi, templateApi } from '../../../services/messageApi.ts'
import { whatsappApi } from '../../../services/whatsappApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { IProduct } from '../../../types/product.ts'

// ============================================================================
// SendProductModal — envio/agendamento de uma oferta aos grupos ativos.
// Compartilhado entre "Explorar ofertas" (O1) e "Minhas ofertas" (O2).
// ============================================================================

export default function SendProductModal({ product, onClose }: { product: IProduct; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [minDateTime] = useState(() =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
  )

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const activeTemplates = (templates ?? []).filter((template) => template.active)

  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const effectiveTemplate =
    templateId ||
    activeTemplates.find((template) => template.marketplace === product.marketplace)?.templateId ||
    activeTemplates.find((template) => template.marketplace === null)?.templateId ||
    ''

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['messages'] })
    void queryClient.invalidateQueries({ queryKey: ['schedules'] })
  }

  const sendNow = useMutation({
    mutationFn: () =>
      messageApi.send({
        whatsappAccountId: effectiveAccount,
        templateId: effectiveTemplate,
        productId: product.productId,
        toAllActiveGroups: true,
      }),
    onSuccess: (message) => {
      invalidate()
      toast.success(`Produto enviado para ${message.summary.sent} grupo(s)!`)
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const schedule = useMutation({
    mutationFn: () =>
      messageApi.schedule({
        whatsappAccountId: effectiveAccount,
        templateId: effectiveTemplate,
        productId: product.productId,
        toAllActiveGroups: true,
        scheduledAt: new Date(scheduleAt).toISOString(),
      }),
    onSuccess: () => {
      invalidate()
      toast.success('Disparo agendado! Veja em Agendamentos.')
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const missing =
    connected.length === 0
      ? { text: 'Conecte uma instância WhatsApp primeiro.', href: '/whatsapp', label: 'Ir para WhatsApp' }
      : activeTemplates.length === 0
        ? { text: 'Crie um template de mensagem primeiro.', href: '/settings/templates', label: 'Ir para Templates' }
        : null

  return (
    <Modal open title="Enviar Produto" description={product.title} onClose={onClose}>
      {missing ? (
        <div className="space-y-3 text-sm text-muted">
          <p>{missing.text}</p>
          <Link to={missing.href}>
            <Button variant="outline" fullWidth>
              {missing.label}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="send-account">Conta</label>
              <select
                id="send-account"
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={effectiveAccount}
                onChange={(event) => setAccountId(event.target.value)}
              >
                {connected.map((account) => (
                  <option key={account.whatsappAccountId} value={account.whatsappAccountId}>
                    {account.displayName || account.instanceName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="send-template">Template</label>
              <select
                id="send-template"
                className="h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={effectiveTemplate}
                onChange={(event) => setTemplateId(event.target.value)}
              >
                {activeTemplates.map((template) => (
                  <option key={template.templateId} value={template.templateId}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-line p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <CalendarClock className="size-4 text-primary" aria-hidden />
                Agendar Disparo
              </h3>
              <p className="mt-1 text-xs text-muted">
                Escolha data e hora para enviar aos grupos com "Enviar Ofertas" ativo.
              </p>
              <input
                type="datetime-local"
                className="mt-3 h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                value={scheduleAt}
                min={minDateTime}
                onChange={(event) => setScheduleAt(event.target.value)}
                aria-label="Data e hora do agendamento"
              />
              <Button
                fullWidth
                variant="outline"
                className="mt-3"
                disabled={!scheduleAt}
                loading={schedule.isPending}
                onClick={() => schedule.mutate()}
              >
                Agendar
              </Button>
            </div>

            <div className="rounded-lg border border-line p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Zap className="size-4 text-warning" aria-hidden />
                Enviar Agora
              </h3>
              <p className="mt-1 text-xs text-muted">
                O envio começará imediatamente para todos os seus grupos ativos.
              </p>
              {!confirming ? (
                <Button fullWidth className="mt-3" onClick={() => setConfirming(true)}>
                  <Send className="size-4" aria-hidden />
                  Enviar Agora
                </Button>
              ) : (
                <div className="mt-3 space-y-2">
                  <Button fullWidth variant="danger" loading={sendNow.isPending} onClick={() => sendNow.mutate()}>
                    Confirmar envio imediato
                  </Button>
                  <Button fullWidth variant="ghost" onClick={() => setConfirming(false)}>
                    Voltar
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
