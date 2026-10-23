import { useState } from 'react'
import { Link } from 'react-router-dom'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  Receipt,
  XCircle,
} from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import { planApi } from '../../../services/planApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL, formatDate } from '../../../utils/format.ts'
import { isPlanLess } from '../../../types/plan.ts'
import { useSubscriptionCheckout } from '../../../hooks/useSubscriptionCheckout.ts'

// ============================================================================
// Minha Assinatura — referência FRONT/docs/002.png.
// Todas as compras são feitas no CHECKOUT HOSPEDADO da PerfectPay (link fixo no
// botão); o acesso aos produtos é liberado pelo webhook. O "número adicional" é
// comprado na Loja (que lista os pacotes de conexão com os links de checkout).
// ============================================================================

// Suporte — placeholder até definir o número oficial do produto
const SUPPORT_WHATSAPP = '5500000000000'

type StatusVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

const STATUS_LABELS: Record<string, { label: string; variant: StatusVariant }> = {
  active: { label: 'Pago', variant: 'success' },
  trialing: { label: 'Experimental', variant: 'info' },
  canceled: { label: 'Cancelado', variant: 'danger' },
  past_due: { label: 'Atrasado', variant: 'warning' },
  unpaid: { label: 'Não pago', variant: 'danger' },
  incomplete: { label: 'Incompleto', variant: 'neutral' },
  inactive: { label: 'Sem plano', variant: 'neutral' },
}

function statusBadge(status: string | null) {
  const info = (status && STATUS_LABELS[status]) || { label: status ?? '—', variant: 'neutral' as const }
  return <Badge variant={info.variant}>{info.label}</Badge>
}

export default function SubscriptionPage() {
  const queryClient = useQueryClient()
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [providerCancelUrl, setProviderCancelUrl] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['subscription'],
    queryFn: planApi.getMySubscription,
  })
  const { data: checkout } = useSubscriptionCheckout()
  const checkoutUrl = safeExternalUrl(checkout?.checkoutUrl)
  const cancel = useMutation({
    mutationFn: () => planApi.cancel(),
    onSuccess: (result) => {
      setCancelConfirmOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['subscription'] })
      if (result.providerCancelRequired) {
        setProviderCancelUrl(result.providerCancelUrl ?? 'https://app.perfectpay.com.br/customer')
        toast.warning('Assinatura cancelada aqui. Falta encerrar a cobrança recorrente no portal da PerfectPay.', {
          action: {
            label: 'Abrir portal',
            onClick: () => window.open(result.providerCancelUrl ?? 'https://app.perfectpay.com.br/customer', '_blank', 'noopener'),
          },
        })
      } else {
        toast.success('Assinatura cancelada. O acesso permanece até o fim do período.')
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const subscription = data?.subscription
  const cancelPortalUrl = providerCancelUrl ?? subscription?.providerCancelUrl ?? null
  const history = data?.history ?? []
  const isActive = subscription?.status === 'active' || subscription?.status === 'trialing'
  const isMock = subscription?.provider === 'mock'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Minha Assinatura</h1>
        <p className="mt-1 text-sm text-muted">
          Gerencie seu plano e acompanhe seus pagamentos.
          {isMock && (
            <span className="ml-1 rounded bg-info px-1.5 py-0.5 text-xs font-semibold text-primary">
              modo mock — nenhuma cobrança real
            </span>
          )}
        </p>
      </div>

      {isPlanLess(subscription?.planNickname) && !isActive && (
        <Card className="flex items-start gap-3 border border-primary/30 bg-info/40 p-4">
          <CreditCard className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-ink">Você ainda não tem um plano ativo</p>
            <p className="mt-0.5 text-sm text-muted">
              Assine para liberar os recursos: conexões de WhatsApp, grupos de envio e automações. O plano
              inclui <strong>1 número</strong> de WhatsApp; números extras podem ser adicionados à parte.
            </p>
          </div>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Status da Conta */}
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-lg bg-success/10 text-success">
                  <CheckCircle2 className="size-4.5" aria-hidden />
                </span>
                <h2 className="text-sm font-bold text-ink">Status da Conta</h2>
              </div>
              {subscription?.cancelAtPeriodEnd ? (
                <Badge variant="danger">CANCELAMENTO AGENDADO</Badge>
              ) : (
                <Badge variant={isActive ? 'success' : 'neutral'}>{isActive ? 'ATIVA' : 'INATIVA'}</Badge>
              )}
            </div>

            {isLoading || !subscription ? (
              <div className="space-y-3">
                <div className="h-5 w-2/3 animate-pulse rounded bg-hover" />
                <div className="h-5 w-1/2 animate-pulse rounded bg-hover" />
                <div className="h-5 w-1/3 animate-pulse rounded bg-hover" />
              </div>
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Plano Atual</dt>
                  <dd className="font-semibold text-ink">{subscription.planName ?? 'Sem plano'}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Ciclo de Cobrança</dt>
                  <dd className="font-semibold text-ink">
                    {formatBRL(subscription.priceCents)}/{subscription.interval === 'year' ? 'ano' : 'mês'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-muted">
                    <CalendarDays className="size-4" aria-hidden />
                    Próxima Renovação
                  </dt>
                  <dd className="font-semibold text-ink">{formatDate(subscription.currentPeriodEnd)}</dd>
                </div>
              </dl>
            )}
          </Card>

          {cancelPortalUrl && (
            <Card className="border border-warning/40 bg-warning/5 p-5">
              <h2 className="text-sm font-bold text-ink">Falta encerrar a cobrança na PerfectPay</h2>
              <p className="mt-1 text-sm text-muted">
                Seu acesso já está garantido até o fim do período pago. Para interromper a cobrança recorrente,
                entre no portal da PerfectPay, abra “Minhas Compras”, selecione a assinatura e escolha
                “Configurar Pagamento” → “Deseja cancelar sua assinatura”.
              </p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => window.open(cancelPortalUrl, '_blank', 'noopener,noreferrer')}
              >
                Abrir portal da PerfectPay
              </Button>
            </Card>
          )}

          {/* Números de WhatsApp — assinatura × números adicionais (ciclos independentes) */}
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-lg bg-whatsapp/10 text-whatsapp">
                  <CreditCard className="size-4.5" aria-hidden />
                </span>
                <h2 className="text-sm font-bold text-ink">Números de WhatsApp</h2>
              </div>
              <Badge variant="info">{data?.effectiveWhatsappConnections ?? 0} disponíveis</Badge>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">Incluídos no plano</dt>
                <dd className="font-semibold text-ink">{subscription?.limits?.whatsappConnections ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">Números adicionais</dt>
                <dd className="font-semibold text-ink">{data?.extraWhatsappConnections ?? 0}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              Os números adicionais têm ciclo próprio (não renovam junto com o plano) e só funcionam com a assinatura ativa.
            </p>
            <Link to="/store" className="mt-4 inline-block">
              <Button variant="outline">
                <Plus className="size-4" aria-hidden />
                Comprar número adicional
              </Button>
            </Link>
          </Card>

          {/* Histórico de Pagamentos */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-success/10 text-success">
                <Receipt className="size-4.5" aria-hidden />
              </span>
              <div>
                <h2 className="text-sm font-bold text-ink">Histórico de Pagamentos</h2>
                <p className="text-xs text-muted">Acompanhe suas cobranças e acesse seus comprovantes</p>
              </div>
            </div>

            {history.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line py-8 text-center text-sm text-muted">
                Nenhum pagamento registrado ainda.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                      <th className="pb-2 pr-4 font-semibold">Vencimento</th>
                      <th className="pb-2 pr-4 font-semibold">Plano</th>
                      <th className="pb-2 pr-4 font-semibold">Valor</th>
                      <th className="pb-2 pr-4 font-semibold">Status</th>
                      <th className="pb-2 font-semibold">Fatura</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item, index) => (
                      <tr key={`${item.date ?? 'sem-data'}-${index}`} className="border-b border-line/60 last:border-0">
                        <td className="py-3 pr-4 text-ink">{formatDate(item.date)}</td>
                        <td className="py-3 pr-4 text-ink">{item.planName ?? '—'}</td>
                        <td className="py-3 pr-4 font-medium text-ink">{formatBRL(item.priceCents)}</td>
                        <td className="py-3 pr-4">{statusBadge(item.status)}</td>
                        <td className="py-3">
                          {item.invoiceUrl ? (
                            <a
                              href={safeExternalUrl(item.invoiceUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-primary hover:underline"
                            >
                              Ver Fatura
                            </a>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              {checkoutUrl && (
                <a href={checkoutUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="primary">
                    <CreditCard className="size-4" aria-hidden />
                    {subscription?.planNickname ? 'Alterar assinatura' : 'Assinar agora'}
                  </Button>
                </a>
              )}
              {subscription?.subscriptionId && !subscription.cancelAtPeriodEnd && (
                <Button
                  variant="outline"
                  className="border-danger text-danger hover:bg-danger/5"
                  onClick={() => setCancelConfirmOpen(true)}
                >
                  <XCircle className="size-4" aria-hidden />
                  Cancelar assinatura
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Suporte */}
        <Card className="p-6">
          <h2 className="text-sm font-bold text-ink">Precisa de ajuda?</h2>
          <p className="mt-1 text-xs text-muted">Nossa equipe está sempre disponível para ajudar.</p>
          <ul className="mt-4 space-y-2.5 text-sm text-ink">
            <li className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-whatsapp/10 text-whatsapp">
                <CreditCard className="size-4" aria-hidden />
              </span>
              WhatsApp: (00) 00000-0000
            </li>
            <li className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-info text-primary">
                <Clock className="size-4" aria-hidden />
              </span>
              Seg-Sex: 9h às 17h
            </li>
          </ul>
          <a
            href={`https://wa.me/${SUPPORT_WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 block"
          >
            <Button variant="success" fullWidth>
              Suporte via WhatsApp
            </Button>
          </a>
        </Card>
      </div>

      {/* Modal Cancelar */}
      <Modal
        open={cancelConfirmOpen}
        title="Cancelar assinatura"
        description="Seu acesso continua ativo até o fim do período já pago."
        onClose={() => setCancelConfirmOpen(false)}
      >
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setCancelConfirmOpen(false)}>
            Manter assinatura
          </Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
            Confirmar cancelamento
          </Button>
        </div>
      </Modal>
    </div>
  )
}
