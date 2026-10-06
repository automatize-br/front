import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Info, Link2, Settings, Trash2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Tooltip from '../../../components/ui/Tooltip.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { NETWORK_LABELS } from '../../../types/marketplace.ts'
import type { AffiliateNetwork, IMarketplaceNetworkView, MarketplaceAccountStatus } from '../../../types/marketplace.ts'

const STATUS_BADGES: Record<MarketplaceAccountStatus, { label: string; variant: 'success' | 'danger' | 'warning' | 'neutral' }> = {
  CONNECTED: { label: 'Conectada', variant: 'success' },
  DISCONNECTED: { label: 'Desconectada', variant: 'neutral' },
  ERROR: { label: 'Erro', variant: 'danger' },
  EXPIRED: { label: 'Expirada', variant: 'warning' },
}
const NOT_CONNECTED = { label: 'Não conectada', variant: 'neutral' as const }

// ============================================================================
// Rede de afiliados (ex.: Awin) — 1 credencial por usuário, herdada por TODAS
// as lojas da rede. Evita repetir o Publisher ID em cada loja.
// ============================================================================

interface NetworkCardProps {
  network: AffiliateNetwork
  description: string
  account: IMarketplaceNetworkView | undefined
}

function initialValue(account: IMarketplaceNetworkView | undefined, key: string): string {
  const stored = account?.credentials?.[key]
  return typeof stored === 'string' ? stored : ''
}

export default function NetworkCard({ network, description, account }: NetworkCardProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [publisherId, setPublisherId] = useState(() => initialValue(account, 'publisherId'))
  const [clickref, setClickref] = useState(() => initialValue(account, 'clickref'))
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [attempted, setAttempted] = useState(false)

  const label = NETWORK_LABELS[network]
  const status = account ? STATUS_BADGES[account.status] : NOT_CONNECTED

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['platforms'] })
  }

  function openModal() {
    setPublisherId(initialValue(account, 'publisherId'))
    setClickref(initialValue(account, 'clickref'))
    setConfirmDisconnect(false)
    setAttempted(false)
    setOpen(true)
  }

  const save = useMutation({
    mutationFn: () => marketplaceApi.saveNetwork(network, { publisherId: publisherId.trim(), clickref: clickref.trim() || null }),
    onSuccess: () => {
      invalidate()
      setOpen(false)
      toast.success(`Rede ${label} salva com sucesso!`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const disconnect = useMutation({
    mutationFn: () => marketplaceApi.deleteNetwork(network),
    onSuccess: () => {
      setPublisherId('')
      setClickref('')
      setConfirmDisconnect(false)
      setOpen(false)
      invalidate()
      toast.success('Conexão de rede removida.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface text-primary">
          <Link2 className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 flex-1 truncate text-base font-bold text-ink">Rede {label}</h3>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
      </div>

      <div className="mt-auto">
        <Button variant={account ? 'outline' : 'primary'} fullWidth onClick={openModal}>
          <Settings className="size-4" aria-hidden />
          {account ? 'Configurar rede' : 'Conectar rede'}
        </Button>
      </div>

      <Modal
        open={open}
        title={account ? `Configurar rede ${label}` : `Conectar rede ${label}`}
        description="A credencial da rede vale para todas as lojas dela."
        onClose={() => setOpen(false)}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg bg-info px-3.5 py-2.5 text-xs text-ink">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              Informe o seu <strong>Publisher ID</strong> da {label} uma única vez. Todas as lojas {label} usam esta
              credencial; cada loja só precisa do próprio ID (awinmid).
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="network-publisher" className="text-sm font-medium text-ink">
              Publisher ID (awinaffid)
            </label>
            <Tooltip label={`Seu Publisher ID da ${label}.`}>
              <span tabIndex={0} aria-label="Ajuda: Publisher ID" className="text-muted">
                <Info className="size-3.5" aria-hidden />
              </span>
            </Tooltip>
          </div>
          <InputField
            id="network-publisher"
            placeholder="Ex: 1234567"
            autoComplete="off"
            value={publisherId}
            error={attempted && !publisherId.trim() ? 'Informe o Publisher ID' : null}
            onChange={(event) => setPublisherId(event.target.value)}
          />

          <div className="flex items-center gap-1.5">
            <label htmlFor="network-clickref" className="text-sm font-medium text-ink">
              Sub-ID (clickref)
            </label>
            <span className="text-xs italic text-muted">Opcional</span>
            <Tooltip label="Identifica a origem das vendas (ex.: grupo/campanha).">
              <span tabIndex={0} aria-label="Ajuda: clickref" className="text-muted">
                <Info className="size-3.5" aria-hidden />
              </span>
            </Tooltip>
          </div>
          <InputField
            id="network-clickref"
            placeholder="Ex: grupo-ofertas"
            autoComplete="off"
            value={clickref}
            onChange={(event) => setClickref(event.target.value)}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {account &&
            (!confirmDisconnect ? (
              <Button variant="outline" className="border-danger text-danger hover:bg-danger/5" onClick={() => setConfirmDisconnect(true)}>
                Desconectar
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setConfirmDisconnect(false)}>
                  Cancelar
                </Button>
                <Button variant="danger" loading={disconnect.isPending} onClick={() => disconnect.mutate()}>
                  <Trash2 className="size-4" aria-hidden />
                  Confirmar
                </Button>
              </div>
            ))}

          <Button
            className="ml-auto"
            loading={save.isPending}
            onClick={() => {
              if (!publisherId.trim()) {
                setAttempted(true)
                toast.error('Informe o Publisher ID.')
                return
              }
              save.mutate()
            }}
          >
            Salvar
          </Button>
        </div>
      </Modal>
    </Card>
  )
}
