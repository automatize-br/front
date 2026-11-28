import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Info, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { socialApi } from '../../../services/socialApi.ts'
import type {
  SocialAccount,
  SocialAgencyPlatform,
  SocialPlatform,
} from '../../../types/social.ts'
import SocialPlatformCard from '../components/SocialPlatformCard.tsx'
import AgencyProgramCard from '../components/AgencyProgramCard.tsx'

// ============================================================================
// Redes Sociais — produto separado (add-on).
//
// Um card por plataforma, com status/entitlement/conta independentes. O OAuth
// real redireciona para a plataforma; no provider `mock` o front simula o
// retorno para permitir testar o fluxo sem sair da página.
// ============================================================================

export default function SocialPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const statusQuery = useQuery({
    queryKey: ['social-status'],
    queryFn: socialApi.getStatus,
    retry: false,
  })
  const accountsQuery = useQuery({
    queryKey: ['social-accounts'],
    queryFn: () => socialApi.listAccounts(),
    retry: false,
  })
  const agencyQuery = useQuery({
    queryKey: ['social-agency'],
    queryFn: socialApi.getAgency,
    retry: false,
    enabled: statusQuery.data?.agency?.enabled === true,
  })

  async function refresh(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['social-status'] }),
      queryClient.invalidateQueries({ queryKey: ['social-accounts'] }),
    ])
  }

  const completeMutation = useMutation({
    mutationFn: (ticket: string) => socialApi.completeOAuth(ticket),
    onSuccess: async () => {
      toast.success('Conta conectada com sucesso.')
      await refresh()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const connectMutation = useMutation({
    mutationFn: async (platform: SocialPlatform): Promise<SocialAccount | null> => {
      const start = await socialApi.startOAuth(platform)

      // Mock: simula o retorno da plataforma sem abrir uma página externa.
      if (statusQuery.data?.provider === 'mock') {
        const state = new URL(start.authUrl).searchParams.get('state')
        if (!state) throw new Error('State OAuth ausente na URL de autorização.')
        const callback = await socialApi.mockCallback(state)
        return socialApi.completeOAuth(callback.ticket)
      }

      window.location.assign(start.authUrl)
      return null
    },
    onSuccess: async (account) => {
      if (!account) return
      toast.success('Conta conectada com sucesso.')
      await refresh()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const disconnectMutation = useMutation({
    mutationFn: (socialAccountId: string) => socialApi.disconnect(socialAccountId),
    onSuccess: async () => {
      toast.success('Conta desconectada.')
      await refresh()
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  const requestAgencyMutation = useMutation({
    mutationFn: (input: { platform: SocialAgencyPlatform; handle: string }) =>
      socialApi.requestAgencyLink({ ...input, acceptContract: true }),
    onSuccess: async () => {
      toast.success('Pedido de vínculo enviado. A aprovação é manual.')
      await queryClient.invalidateQueries({ queryKey: ['social-agency'] })
      await queryClient.invalidateQueries({ queryKey: ['social-status'] })
    },
    onError: (error: unknown) => toast.error(toApiError(error).message),
  })

  // Retorno do OAuth: o backend manda `#social_ticket=...` (fragmento, não
  // query). Conclui autenticado e limpa o hash para não ficar no histórico.
  const completeOAuth = completeMutation.mutate
  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '')
    if (!raw) return

    const params = new URLSearchParams(raw)
    const ticket = params.get('social_ticket')
    const error = params.get('social_error')
    if (!ticket && !error) return

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    if (error) {
      toast.error(error)
      return
    }
    if (ticket) completeOAuth(ticket)
  }, [completeOAuth])

  const accountsByPlatform = useMemo(() => {
    const map = new Map<SocialPlatform, SocialAccount[]>()
    for (const account of accountsQuery.data ?? []) {
      const current = map.get(account.platform) ?? []
      current.push(account)
      map.set(account.platform, current)
    }
    return map
  }, [accountsQuery.data])

  if (statusQuery.isLoading) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted">Carregando Redes Sociais…</p>
      </Card>
    )
  }

  if (statusQuery.isError || !statusQuery.data) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Share2 className="mx-auto size-8 text-muted" aria-hidden />
        <h1 className="mt-3 text-xl font-bold text-ink">Redes Sociais</h1>
        <p className="mt-2 text-sm text-muted">
          Não foi possível carregar o módulo agora. Tente novamente em instantes.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => void statusQuery.refetch()}>
          Tentar novamente
        </Button>
      </Card>
    )
  }

  const status = statusQuery.data

  if (!status.enabled) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Share2 className="mx-auto size-8 text-muted" aria-hidden />
        <div className="mt-3 flex items-center justify-center gap-2">
          <h1 className="text-xl font-bold text-ink">Redes Sociais</h1>
          <Badge variant="warning">Em rollout</Badge>
        </div>
        <p className="mt-2 text-sm text-muted">
          O módulo ainda não está disponível para sua conta. Fale com o suporte para entrar na
          lista de liberação.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/dashboard')}>
          Voltar ao dashboard
        </Button>
      </Card>
    )
  }

  const visiblePlatforms = status.platforms.filter((platform) => platform.enabled)

  if (visiblePlatforms.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl p-8 text-center">
        <Share2 className="mx-auto size-8 text-muted" aria-hidden />
        <h1 className="mt-3 text-xl font-bold text-ink">Redes Sociais</h1>
        <p className="mt-2 text-sm text-muted">
          Nenhuma plataforma está habilitada para sua conta no momento.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => navigate('/dashboard')}>
          Voltar ao dashboard
        </Button>
      </Card>
    )
  }

  const connectingPlatform = connectMutation.isPending
    ? (connectMutation.variables ?? null)
    : null
  const disconnectingId = disconnectMutation.isPending
    ? (disconnectMutation.variables ?? null)
    : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink">Redes Sociais</h1>
            <Badge variant="info">Add-on</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Publique ofertas no Instagram, TikTok, TikTok Shop e Facebook. Produto separado,
            cobrado à parte do plano de WhatsApp.
          </p>
        </div>
        <Badge variant="neutral" title="Provider configurado na API">
          Provider: {status.provider}
        </Badge>
      </div>

      <Card className="flex items-start gap-3 p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-xs text-muted">
          Cada plataforma tem conta, cota e cobrança independentes. Desligar ou remover uma não
          altera o funcionamento das outras.
        </p>
      </Card>

      {status.agency?.enabled && agencyQuery.data && (
        <AgencyProgramCard
          overview={agencyQuery.data}
          requesting={requestAgencyMutation.isPending}
          onRequest={(platform, handle) => requestAgencyMutation.mutate({ platform, handle })}
        />
      )}

      {accountsQuery.isError && (
        <Card className="p-4">
          <p className="text-xs text-warning">
            Não foi possível carregar as contas conectadas. O status das plataformas continua
            disponível.
          </p>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {visiblePlatforms.map((platform) => (
          <SocialPlatformCard
            key={platform.platform}
            status={platform}
            accounts={accountsByPlatform.get(platform.platform) ?? []}
            connecting={connectingPlatform === platform.platform}
            disconnectingId={disconnectingId}
            entitlementEnforcement={status.entitlementEnforcement}
            onConnect={(selected) => connectMutation.mutate(selected)}
            onDisconnect={(id) => disconnectMutation.mutate(id)}
          />
        ))}
      </div>
    </div>
  )
}
