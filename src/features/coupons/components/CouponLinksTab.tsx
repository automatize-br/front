import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Copy, Link2, Trash2, TriangleAlert } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import { couponApi } from '../../../services/couponApi.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { ICouponLink } from '../../../types/coupon.ts'

// ============================================================================
// Links de cupons — salva páginas, converte em link de afiliado e divulga.
// ============================================================================

interface LinkConvertError {
  message: string
  needsConnection?: boolean
}

export default function CouponLinksTab() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [marketplaceId, setMarketplaceId] = useState<Marketplace | ''>('')
  const [url, setUrl] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [convertErrors, setConvertErrors] = useState<Record<string, LinkConvertError>>({})
  const [removing, setRemoving] = useState<ICouponLink | null>(null)

  const { data: catalog } = useQuery({
    queryKey: ['platforms', 'catalog'],
    queryFn: marketplaceApi.platformCatalog,
  })
  const marketplaceOptions = (catalog ?? []).map((entry) => ({
    value: entry.marketplace,
    label: MARKETPLACE_LABELS[entry.marketplace],
  }))
  const effectiveMarketplace = marketplaceId || catalog?.[0]?.marketplace || ''

  const { data: links, isLoading, isError, refetch } = useQuery({
    queryKey: ['coupon-links'],
    queryFn: couponApi.listLinks,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['coupon-links'] })
  }

  const createLink = useMutation({
    mutationFn: () =>
      couponApi.createLink({ marketplace: effectiveMarketplace as Marketplace, url: url.trim() }),
    onSuccess: () => {
      invalidate()
      setUrl('')
      setFormError(null)
      toast.success('Link salvo!')
    },
    onError: (error) => setFormError(toApiError(error).message),
  })

  const convertLink = useMutation({
    mutationFn: (couponLinkId: string) => couponApi.convertLink(couponLinkId),
    onSuccess: (_link, couponLinkId) => {
      invalidate()
      setConvertErrors((current) => {
        if (!(couponLinkId in current)) return current
        const next = { ...current }
        delete next[couponLinkId]
        return next
      })
    },
    onError: (error, couponLinkId) => {
      const apiError = toApiError(error)
      setConvertErrors((current) => ({
        ...current,
        [couponLinkId]: {
          message: apiError.message,
          needsConnection: apiError.code === 'MARKETPLACE_NOT_CONNECTED',
        },
      }))
    },
  })

  const removeLink = useMutation({
    mutationFn: (couponLinkId: string) => couponApi.removeLink(couponLinkId),
    onSuccess: () => {
      invalidate()
      setRemoving(null)
      toast.success('Link excluído.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function startConvert(couponLinkId: string) {
    setConvertErrors((current) => {
      if (!(couponLinkId in current)) return current
      const next = { ...current }
      delete next[couponLinkId]
      return next
    })
    convertLink.mutate(couponLinkId)
  }

  async function copyLink(link: ICouponLink) {
    try {
      await navigator.clipboard.writeText(link.affiliateUrl ?? link.originalUrl)
      toast.success('Link copiado!')
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  function shareLink(link: ICouponLink) {
    const text = `🎟️ Cupons ${MARKETPLACE_LABELS[link.marketplace]}\n👉 ${link.affiliateUrl ?? link.originalUrl}`
    navigate('/messages', { state: { couponLinkText: text } })
  }

  const items = links ?? []

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <h2 className="text-sm font-bold text-ink">Salvar página de cupons</h2>
        <p className="mt-0.5 text-xs text-muted">
          Salve páginas de cupons e prepare a divulgação nos seus grupos.
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Select
            label="Plataforma"
            className="w-full sm:w-52"
            value={effectiveMarketplace}
            onChange={(value) => {
              setMarketplaceId(value as Marketplace)
              setFormError(null)
            }}
            options={marketplaceOptions}
          />
          <div className="min-w-0 flex-1">
            <InputField
              label="Link da página de cupons"
              placeholder="https://..."
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                setFormError(null)
              }}
            />
          </div>
          <Button
            className="h-11 w-full sm:w-auto"
            loading={createLink.isPending}
            disabled={!effectiveMarketplace}
            onClick={() => createLink.mutate()}
          >
            Salvar link
          </Button>
        </div>
        {formError ? <p className="mt-2 text-xs font-medium text-danger">{formError}</p> : null}
      </Card>

      <div>
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-ink">Links salvos</h2>
          {isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-16" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              icon={TriangleAlert}
              title="Não foi possível carregar os links"
              description="Tente novamente em instantes."
              action={
                <Button variant="outline" className="h-11 sm:h-10" onClick={() => void refetch()}>
                  Tentar novamente
                </Button>
              }
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Link2}
              title="Nenhum link salvo ainda"
              description="Salve uma página de cupons acima."
            />
          ) : (
            <div className="space-y-2">
              {items.map((link) => {
                const affiliate = Boolean(link.affiliateUrl)
                const displayUrl = link.affiliateUrl ?? link.originalUrl
                const convertError = convertErrors[link.couponLinkId]
                return (
                  <div key={link.couponLinkId} className="rounded-lg border border-line p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 items-center gap-2 lg:w-40 lg:shrink-0">
                        <MarketplaceLogo marketplace={link.marketplace} className="size-5" />
                        <span className="truncate text-sm font-medium text-ink">
                          {MARKETPLACE_LABELS[link.marketplace]}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink" title={displayUrl}>
                          {displayUrl}
                        </p>
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 text-xs ${
                            affiliate ? 'text-success' : 'text-warning'
                          }`}
                        >
                          {affiliate ? (
                            <CheckCircle2 className="size-3.5" aria-hidden />
                          ) : (
                            <TriangleAlert className="size-3.5" aria-hidden />
                          )}
                          {affiliate ? 'Link de afiliado' : 'Link informado'}
                        </span>
                        {convertError ? (
                          <p className="mt-1 text-xs text-danger">
                            {convertError.needsConnection ? (
                              <>
                                Conecte sua conta desta plataforma para converter.{' '}
                                <Link
                                  to="/settings/platforms"
                                  className="font-semibold text-primary hover:underline"
                                >
                                  Ir para Plataformas
                                </Link>
                              </>
                            ) : (
                              convertError.message
                            )}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                        {!affiliate ? (
                          <Button
                            variant="outline"
                            className="h-11 w-full lg:h-9 lg:w-auto"
                            loading={convertLink.isPending && convertLink.variables === link.couponLinkId}
                            onClick={() => startConvert(link.couponLinkId)}
                          >
                            Converter em link de afiliado
                          </Button>
                        ) : null}
                        <div className="flex items-center justify-between gap-2 lg:justify-end">
                          <Button
                            variant="ghost"
                            className="h-11 px-3 lg:h-9"
                            onClick={() => shareLink(link)}
                          >
                            Divulgar
                          </Button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Copiar link"
                              title="Copiar link"
                              onClick={() => void copyLink(link)}
                              className="flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
                            >
                              <Copy className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              aria-label="Excluir link"
                              title="Excluir link"
                              onClick={() => setRemoving(link)}
                              className="flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger/5 hover:text-danger"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
        <p className="mt-2 text-xs text-muted">
          Link informado é enviado como está, sem a sua comissão. Converta antes de divulgar.
        </p>
      </div>

      <AlertDialog
        open={removing !== null}
        title="Excluir link?"
        description="O link salvo será removido."
        confirmLabel="Excluir"
        variant="danger"
        loading={removeLink.isPending}
        onConfirm={() => removing && removeLink.mutate(removing.couponLinkId)}
        onClose={() => setRemoving(null)}
      />
    </div>
  )
}
