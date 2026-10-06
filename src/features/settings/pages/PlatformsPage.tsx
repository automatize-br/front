import { useId, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  Clock,
  Cpu,
  Footprints,
  Gift,
  Info,
  Music2,
  Package,
  PlugZap,
  Plus,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Shirt,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Tv,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Tooltip from '../../../components/ui/Tooltip.tsx'
import NetworkCard from '../components/NetworkCard.tsx'
import PlatformHelpModal from '../components/PlatformHelpModal.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatDate } from '../../../utils/format.ts'
import { PLATFORM_LOGOS } from '../platformLogos.ts'
import type {
  IMarketplaceAccountView,
  Marketplace,
  MarketplaceAccountStatus,
  MarketplaceCapability,
} from '../../../types/marketplace.ts'

// ============================================================================
// Plataformas — grade de cards (referência: FRONTEND-MOCK
// "platform-integrations.tsx"): logo + status + stats, com a configuração num
// modal. Segredos nunca são re-exibidos: voltam mascarados (SECRET_MASK) e, se
// reenviados sem mudança, o servidor preserva o valor.
// ============================================================================

interface FieldConfig {
  name: string
  label: string
  placeholder?: string
  helper?: string
  tip?: string
  secret?: boolean
  optional?: boolean
  list?: boolean
  maxItems?: number
  section?: string
  // Extraído do link e enviado no save, mas não renderizado como campo
  // (ex.: publisherId da Awin, que pertence à REDE).
  hidden?: boolean
}

interface PlatformConfig {
  marketplace: Marketplace
  name: string
  description: string
  icon: LucideIcon
  iconClass: string
  info?: string
  // Plataforma que consegue extrair credenciais de um link de afiliado
  linkExtract?: boolean
  // Texto do bloco de extração por link (sobrescreve o padrão)
  linkExtractHint?: string
  fields: FieldConfig[]
}

// Campos das lojas da rede Awin: a loja guarda o merchantId; o publisherId
// (opcional) configura a REDE — preenchido automaticamente pelo link.
const AWIN_STORE_FIELDS: FieldConfig[] = [
  {
    name: 'merchantId',
    label: 'ID da loja na Awin (awinmid)',
    placeholder: 'Ex: 17629',
    tip: 'Identificador da loja dentro da Awin — vem no seu link de afiliado (awinmid=...).',
  },
  {
    // Não renderizado: configura a REDE Awin a partir do link (ou fica vazio e
    // herda o que já estiver na rede). Editável no card "Rede Awin".
    name: 'publisherId',
    label: 'Publisher ID (Awin)',
    optional: true,
    hidden: true,
  },
]

const AWIN_LINK_HINT =
  'Cole o SEU link de afiliado da Awin (começa com awin1.com/cread.php) — extraímos o ID da loja e configuramos a Rede Awin automaticamente.'

function awinStore(
  marketplace: Marketplace,
  name: string,
  description: string,
  icon: LucideIcon,
  iconClass: string,
): PlatformConfig {
  return {
    marketplace,
    name,
    description,
    icon,
    iconClass,
    linkExtract: true,
    linkExtractHint: AWIN_LINK_HINT,
    fields: AWIN_STORE_FIELDS,
  }
}

const PLATFORM_CONFIGS: PlatformConfig[] = [
  {
    marketplace: 'shopee',
    name: 'Shopee',
    description: 'Configure os dados da sua conta Shopee para integração.',
    linkExtract: true,
    icon: ShoppingBag,
    iconClass: 'bg-warning/15 text-warning',
    fields: [
      { name: 'appId', label: 'App ID Shopee', placeholder: 'Insira o App ID', tip: 'Código da sua conta no painel Open API da Shopee.' },
      { name: 'apiSecret', label: 'Senha API Shopee (opcional)', placeholder: 'Insira a senha da API', secret: true, optional: true, tip: 'Só para importar produtos (Open API). Não é a senha de login; a conversão de links não precisa dela.' },
      {
        name: 'subIds',
        label: 'Sub IDs de produtos (Máximo: 5)',
        helper: 'Os Sub IDs ajudam a identificar a origem das vendas no painel do Shopee.',
        tip: 'Identificam a origem das vendas nos seus relatórios.',
        list: true,
        maxItems: 5,
        optional: true,
        section: 'Configurações adicionais (opcional)',
      },
    ],
  },
  {
    marketplace: 'amazon',
    name: 'Amazon',
    description: 'Configure seu ID de Afiliado Amazon para gerar links afiliados.',
    linkExtract: true,
    icon: ShoppingCart,
    iconClass: 'bg-info text-primary',
    info: 'Nota: Apenas o ID de Afiliado (Tag) é obrigatório. As credenciais da Creators API habilitam a BUSCA de produtos aqui dentro.',
    fields: [
      { name: 'tag', label: 'Id de Afiliado Amazon', placeholder: 'Ex: automatize-20', tip: 'Sua Tag do Amazon Associados.' },
      { name: 'accessKey', label: 'Credential ID (Creators API)', placeholder: 'Insira o Credential ID', secret: true, optional: true, tip: 'Creators API (sucessora da PA-API): habilita buscar produtos.', section: 'Credenciais da API (opcional)' },
      { name: 'secretKey', label: 'Credential Secret (Creators API)', placeholder: 'Insira o Credential Secret', secret: true, optional: true, tip: 'Aparece uma única vez ao criar a credencial.' },
    ],
  },
  {
    marketplace: 'mercadolivre',
    name: 'Mercado Livre',
    description: 'Configure sua Tag e Código do Mercado Livre para gerar links e usar a integração.',
    linkExtract: true,
    icon: BadgePercent,
    iconClass: 'bg-warning/15 text-warning',
    fields: [
      { name: 'tag', label: 'Tag Mercado Livre', placeholder: 'Insira sua Tag', tip: 'Identificação que aparece nos seus links.' },
      { name: 'code', label: 'Código do Mercado Livre', placeholder: 'Insira o código', secret: true, optional: true, tip: 'Código gerado no programa de afiliados.' },
    ],
  },
  {
    marketplace: 'netshoes',
    name: 'Netshoes (Rakuten)',
    description: 'Configure suas credenciais da Rakuten Advertising para gerar links de afiliado da Netshoes.',
    icon: Shirt,
    iconClass: 'bg-success/10 text-success',
    fields: [
      { name: 'clientId', label: 'Client ID', placeholder: 'Insira o seu Client ID da Rakuten', tip: 'Código da sua conta no Rakuten Advertising.' },
      { name: 'clientSecret', label: 'Client Secret', placeholder: 'Insira o seu Client Secret da Rakuten', secret: true, optional: true, tip: 'Senha vinculada ao seu Client ID.' },
      { name: 'sid', label: 'Account ID (SID)', placeholder: 'Ex: 4695120', optional: true, tip: 'Identificador da sua conta na Rakuten.' },
      { name: 'nominalCoupon', label: 'Meu cupom nominal', placeholder: 'Ex: VINICIUS', helper: 'Cupom que substitui os cupons bloqueados abaixo nas mensagens enviadas.', optional: true, tip: 'Substitui cupons de terceiros nas mensagens.', section: 'Cupons nominais (opcional)' },
      { name: 'blockedCoupons', label: 'Cupons bloqueados', helper: 'Cupons nominais de terceiros que, quando identificados, serão substituídos pelo seu cupom nominal antes do envio.', tip: 'Cupons de terceiros a substituir.', list: true, optional: true },
    ],
  },
  {
    marketplace: 'magalu',
    name: 'Magalu',
    description: 'Configure sua conta do Magalu.',
    icon: Store,
    iconClass: 'bg-info text-primary',
    fields: [{ name: 'partnerStore', label: 'Loja Parceiro Magalu', placeholder: 'Ex: achadinhosofertas', tip: 'Nome da sua loja parceira no Magalu.' }],
  },
  {
    marketplace: 'aliexpress',
    name: 'AliExpress',
    description: 'Gere links de afiliado do AliExpress com a sua chave (aff_short_key).',
    icon: Package,
    iconClass: 'bg-danger/10 text-danger',
    linkExtract: true,
    linkExtractHint: 'Cole um link de produto do AliExpress que JÁ tenha a sua afiliação (contém aff_short_key=...).',
    fields: [
      { name: 'affShortKey', label: 'Chave de afiliado (aff_short_key)', placeholder: 'Ex: abc123', tip: 'Identificador estável do afiliado no AliExpress. Vem no seu link de afiliado.' },
      { name: 'apiKey', label: 'App Key (Affiliate Open API)', placeholder: 'Insira o App Key', optional: true, tip: 'Habilita a busca de produtos. Obtido no Portals/console do AliExpress.', section: 'API de afiliados (opcional — busca)' },
      { name: 'apiSecret', label: 'App Secret', placeholder: 'Insira o App Secret', secret: true, optional: true, tip: 'Senha do app de afiliados (mesma conta do Tracking ID).' },
      { name: 'trackingId', label: 'Tracking ID (PID)', placeholder: 'Ex: meupid', optional: true, tip: 'Criado no Portals (Account → Tracking ID). Identifica a origem da venda.' },
    ],
  },
  {
    marketplace: 'tiktokshop',
    name: 'TikTok Shop',
    description: 'Gere links de afiliado do TikTok Shop com o seu ID de afiliado.',
    icon: Music2,
    iconClass: 'bg-ink/10 text-ink',
    fields: [{ name: 'affId', label: 'ID de afiliado (aff_id)', placeholder: 'Insira o seu aff_id', tip: 'Identificador de afiliado do TikTok Shop.' }],
  },
  {
    marketplace: 'shein',
    name: 'Shein',
    description: 'Gere links de afiliado da Shein com o seu ID de afiliado.',
    icon: Shirt,
    iconClass: 'bg-ink/10 text-ink',
    fields: [{ name: 'affId', label: 'ID de afiliado (aff_id)', placeholder: 'Insira o seu aff_id', tip: 'Identificador de afiliado da Shein.' }],
  },
  {
    marketplace: 'temu',
    name: 'Temu',
    description: 'Gere links de afiliado da Temu com o seu ID de afiliado.',
    icon: Gift,
    iconClass: 'bg-warning/15 text-warning',
    fields: [{ name: 'affId', label: 'ID de afiliado (aff_id)', placeholder: 'Insira o seu aff_id', tip: 'Identificador de afiliado da Temu.' }],
  },
  awinStore('casasbahia', 'Casas Bahia', 'Gere links de afiliado da Casas Bahia (rede Awin).', Store, 'bg-danger/10 text-danger'),
  awinStore('pontofrio', 'Ponto Frio', 'Gere links de afiliado do Ponto Frio (rede Awin).', Tv, 'bg-info text-primary'),
  awinStore('americanas', 'Americanas', 'Gere links de afiliado das Americanas (rede Awin).', ShoppingBag, 'bg-danger/10 text-danger'),
  awinStore('kabum', 'KaBuM!', 'Gere links de afiliado da KaBuM! (rede Awin).', Cpu, 'bg-info text-primary'),
  awinStore('centauro', 'Centauro', 'Gere links de afiliado da Centauro (rede Awin).', Footprints, 'bg-success/10 text-success'),
  awinStore('renner', 'Renner', 'Gere links de afiliado da Renner (rede Awin).', Shirt, 'bg-ink/10 text-ink'),
  awinStore('riachuelo', 'Riachuelo', 'Gere links de afiliado da Riachuelo (rede Awin).', Shirt, 'bg-ink/10 text-ink'),
  awinStore('dafiti', 'Dafiti', 'Gere links de afiliado da Dafiti (rede Awin).', Footprints, 'bg-success/10 text-success'),
  awinStore('zattini', 'Zattini', 'Gere links de afiliado da Zattini (rede Awin).', Footprints, 'bg-success/10 text-success'),
  awinStore('boticario', 'O Boticário', 'Gere links de afiliado do O Boticário (rede Awin).', Sparkles, 'bg-success/10 text-success'),
]

const STATUS_BADGES: Record<MarketplaceAccountStatus, { label: string; variant: 'success' | 'danger' | 'warning' | 'neutral' }> = {
  CONNECTED: { label: 'Conectada', variant: 'success' },
  DISCONNECTED: { label: 'Desconectada', variant: 'neutral' },
  ERROR: { label: 'Erro', variant: 'danger' },
  EXPIRED: { label: 'Expirada', variant: 'warning' },
}

const NOT_CONNECTED = { label: 'Não conectada', variant: 'neutral' as const }

function initialValues(config: PlatformConfig, account?: IMarketplaceAccountView): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of config.fields) {
    if (field.list) continue
    const stored = account?.credentials?.[field.name]
    values[field.name] = typeof stored === 'string' ? stored : ''
  }
  return values
}

function initialLists(config: PlatformConfig, account?: IMarketplaceAccountView): Record<string, string[]> {
  const lists: Record<string, string[]> = {}
  for (const field of config.fields) {
    if (!field.list) continue
    const stored = account?.credentials?.[field.name]
    lists[field.name] = Array.isArray(stored) ? stored.map((item) => String(item)) : []
  }
  return lists
}

function PlatformLogo({ config }: { config: PlatformConfig }) {
  const Icon = config.icon
  const logo = PLATFORM_LOGOS[config.marketplace]
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface">
      {logo ? (
        <img src={logo} alt="" aria-hidden className="size-14 object-contain p-2.5" />
      ) : (
        <span className={`grid size-14 place-items-center ${config.iconClass}`}>
          <Icon className="size-6" aria-hidden />
        </span>
      )}
    </span>
  )
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <p className="truncate text-[11px] text-muted">{label}</p>
        <p className="truncate text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  )
}

function FieldLabel({
  htmlFor,
  id,
  field,
  extracted,
}: {
  htmlFor?: string
  id?: string
  field: FieldConfig
  extracted?: boolean
}) {
  return (
    <div className="mb-1.5 flex items-center gap-1.5">
      <label htmlFor={htmlFor} id={id} className="text-sm font-medium text-ink">
        {field.label}
      </label>
      {field.optional && <span className="text-xs italic text-muted">Opcional</span>}
      {extracted && (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-success">
          <CheckCircle2 className="size-3.5" aria-hidden />
          do link
        </span>
      )}
      {field.tip && (
        <Tooltip label={field.tip}>
          <span tabIndex={0} aria-label={`Ajuda: ${field.label}`} className="text-muted">
            <Info className="size-3.5" aria-hidden />
          </span>
        </Tooltip>
      )}
    </div>
  )
}

function credentialsStat(account: IMarketplaceAccountView | undefined): string {
  if (!account) return 'Aguardando'
  if (account.status === 'ERROR') return 'Revisar'
  if (account.status === 'EXPIRED') return 'Expiradas'
  if (account.status === 'DISCONNECTED') return 'Desconectadas'
  return 'Configuradas'
}

interface PlatformCardProps {
  config: PlatformConfig
  account: IMarketplaceAccountView | undefined
  capability: MarketplaceCapability | undefined
  loadingCapabilities?: boolean
}

function PlatformCard({ config, account, capability, loadingCapabilities = false }: PlatformCardProps) {
  const queryClient = useQueryClient()
  const baseId = useId()
  const [open, setOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(config, account))
  const [lists, setLists] = useState<Record<string, string[]>>(() => initialLists(config, account))
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [extractLink, setExtractLink] = useState('')
  // Campos preenchidos pelo link (mostram "do link ✓")
  const [extractedFields, setExtractedFields] = useState<Record<string, boolean>>({})
  // Campos que o usuário destravou para editar manualmente
  const [unlockedFields, setUnlockedFields] = useState<Record<string, boolean>>({})

  const initial = useMemo(
    () => ({ values: initialValues(config, account), lists: initialLists(config, account) }),
    [config, account],
  )
  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initial.values) || JSON.stringify(lists) !== JSON.stringify(initial.lists),
    [values, lists, initial],
  )
  const missingRequired = useMemo(
    () =>
      new Set(
        config.fields
          .filter((field) => !field.optional && !field.list && !(values[field.name] ?? '').trim())
          .map((field) => field.name),
      ),
    [config, values],
  )

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['platforms'] })
  }

  function openModal() {
    setValues(initialValues(config, account))
    setLists(initialLists(config, account))
    setConfirmDisconnect(false)
    setExtractLink('')
    setExtractedFields({})
    setUnlockedFields({})
    setAttempted(false)
    setOpen(true)
  }

  // Onboarding: preenche os campos a partir de um link de afiliado do usuário
  const extract = useMutation({
    mutationFn: () => marketplaceApi.parseLink(config.marketplace, extractLink.trim()),
    onSuccess: (credentials) => {
      const nextValues = { ...values }
      const nextLists = { ...lists }
      const found: Record<string, boolean> = {}
      for (const field of config.fields) {
        const value = credentials[field.name]
        // Não sobrescreve com vazio/nulo (preserva segredos já salvos)
        if (value === undefined || value === null || value === '') continue
        if (field.list) {
          const items = (Array.isArray(value) ? value : [value]).map(String).filter(Boolean)
          if (items.length === 0) continue
          nextLists[field.name] = items
        } else {
          nextValues[field.name] = String(value)
        }
        found[field.name] = true
      }
      setValues(nextValues)
      setLists(nextLists)
      setExtractedFields((current) => ({ ...current, ...found }))
      toast.success('Dados extraídos do link! Confira e salve.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const save = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {}
      for (const field of config.fields) {
        if (field.list) {
          payload[field.name] = (lists[field.name] ?? []).map((item) => item.trim()).filter(Boolean)
        } else {
          const raw = values[field.name] ?? ''
          if (raw === '') payload[field.name] = field.optional ? null : ''
          else payload[field.name] = raw
        }
      }
      return marketplaceApi.saveCredentials(config.marketplace, payload)
    },
    onSuccess: () => {
      invalidate()
      setOpen(false)
      toast.success(`${config.name} salva com sucesso!`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const test = useMutation({
    mutationFn: () => marketplaceApi.testAccount(config.marketplace),
    onSuccess: (result) => {
      invalidate()
      const label = STATUS_BADGES[result.status].label
      if (result.status === 'CONNECTED') toast.success(`Conexão validada — ${label}.`)
      else toast.error(`Verificação da conexão — status: ${label}.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const disconnect = useMutation({
    mutationFn: () => marketplaceApi.deleteAccount(config.marketplace),
    onSuccess: () => {
      setValues(initialValues(config, undefined))
      setLists(initialLists(config, undefined))
      setConfirmDisconnect(false)
      setOpen(false)
      invalidate()
      toast.success('Integração desconectada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function handleSave() {
    if (missingRequired.size > 0) {
      setAttempted(true)
      toast.error('Preencha os campos obrigatórios antes de salvar.')
      return
    }
    save.mutate()
  }

  const status = account ? STATUS_BADGES[account.status] : NOT_CONNECTED
  const rawSubIds = account?.credentials?.['subIds']
  const subIds = Array.isArray(rawSubIds) ? rawSubIds.length : null

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-4">
        <PlatformLogo config={config} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 flex-1 truncate text-base font-bold text-ink">Integração {config.name}</h3>
            <Badge variant={status.variant} className="shrink-0 whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-current" aria-hidden />
              {status.label}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{config.description}</p>
        </div>
      </div>

      <div className="divide-y divide-line rounded-xl bg-canvas px-4">
        <Stat icon={CalendarClock} label="Última sincronização" value={account?.lastTestAt ? formatDate(account.lastTestAt) : 'Nunca sincronizado'} />
        <Stat icon={Tag} label="Sub IDs ativos" value={subIds === null ? '—' : `${subIds} de 5`} />
        <Stat icon={CheckCircle2} label="Credenciais" value={credentialsStat(account)} />
      </div>

      <div className="mt-auto flex flex-wrap gap-1.5">
        {!account && (loadingCapabilities || !capability || capability.browse === 'soon') ? (
          <Button
            variant="outline"
            className="h-10 w-full rounded-xl px-3 text-[13px]"
            disabled
            title={loadingCapabilities ? 'Carregando…' : 'Integração em breve'}
          >
            <Clock className="size-4" aria-hidden />
            {loadingCapabilities ? 'Carregando…' : 'EM BREVE'}
          </Button>
        ) : (
          <>
            {capability ? (
              <Button
                variant="ghost"
                className="h-10 grow basis-[calc(50%-6px)] rounded-xl px-3 text-[13px]"
                onClick={() => setHelpOpen(true)}
              >
                Ver detalhes
              </Button>
            ) : null}
            <Button
              variant={account ? 'outline' : 'primary'}
              className="h-10 grow basis-[calc(50%-6px)] rounded-xl px-3 text-[13px]"
              onClick={openModal}
            >
              {account ? <Settings className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
              {account ? 'Configurar' : 'Integrar'}
            </Button>
          </>
        )}
      </div>

      <Modal
        open={open}
        title={account ? `Configurar integração ${config.name}` : `Nova integração ${config.name}`}
        description="Conecte sua conta para importar produtos e gerar links de afiliado."
        onClose={() => setOpen(false)}
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          {config.info && (
            <div className="flex items-start gap-2 rounded-lg bg-info px-3.5 py-2.5 text-xs text-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p>{config.info}</p>
            </div>
          )}

          {config.linkExtract && (
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold text-ink">Cole um link com a sua afiliação</p>
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                  Obrigatório
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {config.linkExtractHint ?? (
                  <>
                    Cole um link de produto <strong>que já tenha a sua afiliação</strong> nesta plataforma e clique em{' '}
                    <strong>Extrair</strong> — preenchemos os dados sozinhos. <strong>Só o link já basta</strong> para gerar
                    seus links de afiliado; as chaves de API abaixo são <strong>opcionais</strong> (importar produtos/feed).
                  </>
                )}
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  aria-label="Link do produto com a sua afiliação"
                  className="h-11 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="https://..."
                  value={extractLink}
                  onChange={(event) => setExtractLink(event.target.value)}
                />
                <Button
                  variant="outline"
                  loading={extract.isPending}
                  disabled={!extractLink.trim()}
                  onClick={() => extract.mutate()}
                >
                  Extrair
                </Button>
              </div>
              {Object.keys(extractedFields).length > 0 && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-success"
                >
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Dados extraídos do link — confira os campos abaixo
                </p>
              )}
            </div>
          )}

          {config.fields.map((field) => {
            if (field.hidden) return null
            const sectionDivider = field.section ? (
              <div key={`${field.name}-divider`} className="flex items-center gap-3 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                <span className="h-px flex-1 bg-line" aria-hidden />
                {field.section}
                <span className="h-px flex-1 bg-line" aria-hidden />
              </div>
            ) : null

            if (field.list) {
              const items = lists[field.name] ?? []
              const listId = `${baseId}-${field.name}`
              return (
                <div key={field.name}>
                  {sectionDivider}
                  <FieldLabel id={`${listId}-label`} field={field} extracted={Boolean(extractedFields[field.name])} />
                  <div role="group" aria-labelledby={`${listId}-label`} className="space-y-2">
                    {items.map((item, index) => (
                      <div key={`${field.name}-${index}`} className="flex items-center gap-2">
                        <input
                          aria-label={`${field.label} — item ${index + 1}`}
                          className="h-11 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                          value={item}
                          placeholder={`Item ${index + 1}`}
                          onChange={(event) =>
                            setLists((current) => {
                              const next = [...(current[field.name] ?? [])]
                              next[index] = event.target.value
                              return { ...current, [field.name]: next }
                            })
                          }
                        />
                        <button
                          type="button"
                          className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-danger/5 hover:text-danger"
                          aria-label={`Remover item ${index + 1}`}
                          onClick={() =>
                            setLists((current) => ({
                              ...current,
                              [field.name]: (current[field.name] ?? []).filter((_, i) => i !== index),
                            }))
                          }
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                    {(!field.maxItems || items.length < field.maxItems) && (
                      <button
                        type="button"
                        onClick={() => setLists((current) => ({ ...current, [field.name]: [...(current[field.name] ?? []), ''] }))}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-success px-3 py-1.5 text-xs font-bold uppercase text-success transition-colors hover:bg-success/5"
                      >
                        <Plus className="size-3.5" aria-hidden /> Adicionar
                      </button>
                    )}
                  </div>
                  {field.helper && <p className="mt-1.5 text-xs text-muted">{field.helper}</p>}
                </div>
              )
            }

            const inputId = `${baseId}-${field.name}`
            const lockable = config.linkExtract && !field.optional
            const locked = lockable && !unlockedFields[field.name]
            const fromLink = Boolean(extractedFields[field.name])
            return (
              <div key={field.name}>
                {sectionDivider}
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={inputId} field={field} extracted={fromLink} />
                  {lockable && (
                    <button
                      type="button"
                      className="mb-1.5 text-[11px] font-medium text-primary hover:underline"
                      onClick={() => setUnlockedFields((current) => ({ ...current, [field.name]: !current[field.name] }))}
                    >
                      {locked ? 'editar manualmente' : 'voltar a usar o link'}
                    </button>
                  )}
                </div>
                <InputField
                  id={inputId}
                  placeholder={field.placeholder}
                  hint={
                    locked
                      ? fromLink
                        ? 'Preenchido pelo link ✓'
                        : 'Cole um link acima para preencher'
                      : field.helper
                  }
                  error={
                    attempted && missingRequired.has(field.name)
                      ? locked
                        ? 'Cole um link acima para preencher'
                        : 'Preencha este campo'
                      : null
                  }
                  type={field.secret ? 'password' : 'text'}
                  showPasswordToggle={field.secret}
                  autoComplete="off"
                  // Campos do link ficam read-only (legível/copiável) até destravar
                  readOnly={locked}
                  value={values[field.name] ?? ''}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                />
              </div>
            )
          })}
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

          <div className="ml-auto flex items-center gap-2">
            {account && (
              <Button
                variant="outline"
                loading={test.isPending}
                disabled={isDirty}
                title={isDirty ? 'Salve as alterações antes de verificar.' : undefined}
                onClick={() => test.mutate()}
              >
                <PlugZap className="size-4" aria-hidden />
                Verificar
              </Button>
            )}
            <Button loading={save.isPending} onClick={handleSave}>
              {account ? 'Salvar' : `Integrar ${config.name}`}
            </Button>
          </div>
        </div>

        {account && isDirty && <p className="mt-2 text-right text-xs text-muted">Há alterações não salvas — salve antes de verificar.</p>}
      </Modal>

      {capability ? (
        <PlatformHelpModal
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          name={config.name}
          capability={capability}
          account={account}
        />
      ) : null}
    </Card>
  )
}

export default function PlatformsPage() {
  const {
    data: accounts,
    isLoading,
    isError: accountsError,
    refetch: refetchAccounts,
  } = useQuery({
    queryKey: ['platforms'],
    queryFn: marketplaceApi.listAccounts,
  })
  const { data: networks, isLoading: loadingNetworks } = useQuery({
    queryKey: ['platforms', 'networks'],
    queryFn: marketplaceApi.listNetworks,
  })
  const {
    data: capabilities,
    isLoading: loadingCapabilities,
    isError: capabilitiesError,
    refetch: refetchCapabilities,
  } = useQuery({
    queryKey: ['platforms', 'capabilities'],
    queryFn: marketplaceApi.capabilities,
  })

  const capabilityByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, MarketplaceCapability>()
    for (const capability of capabilities ?? []) map.set(capability.marketplace, capability)
    return map
  }, [capabilities])

  const awinNetwork = (networks ?? []).find((network) => network.network === 'awin')

  // Prateleira por webScraping: "Ativadas" = plataformas que NÓS já preparamos
  // (browse 'scrape'); "Disponíveis" = ainda não (EM BREVE). Ordem alfabética.
  const accountByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, IMarketplaceAccountView>()
    for (const account of accounts ?? []) map.set(account.marketplace, account)
    return map
  }, [accounts])
  const { activatedConfigs, availableConfigs } = useMemo(() => {
    const byName = (a: PlatformConfig, b: PlatformConfig) => a.name.localeCompare(b.name, 'pt-BR')
    const activated: PlatformConfig[] = []
    const available: PlatformConfig[] = []
    for (const config of PLATFORM_CONFIGS) {
      const ready = capabilityByMarketplace.get(config.marketplace)?.browse === 'scrape'
      ;(ready ? activated : available).push(config)
    }
    return { activatedConfigs: activated.sort(byName), availableConfigs: available.sort(byName) }
  }, [capabilityByMarketplace])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Plataformas</h1>
        <p className="mt-1 text-sm text-muted">
          Conecte marketplaces e acompanhe o status das suas integrações. Campos secretos nunca são re-exibidos após salvar.
        </p>
      </div>

      {capabilitiesError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-ink">
          <span className="flex items-center gap-2">
            <Info className="size-4 shrink-0 text-warning" aria-hidden />
            Não foi possível carregar a ajuda e a busca das plataformas.
          </span>
          <Button variant="outline" onClick={() => void refetchCapabilities()}>
            Tentar novamente
          </Button>
        </div>
      ) : null}

      {accountsError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-ink">
          <span className="flex items-center gap-2">
            <Info className="size-4 shrink-0 text-warning" aria-hidden />
            Não foi possível carregar as suas integrações.
          </span>
          <Button variant="outline" onClick={() => void refetchAccounts()}>
            Tentar novamente
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="h-64 animate-pulse rounded-xl bg-hover" />
          ))}
        </div>
      ) : (
        <div className="space-y-5 pb-8">
          <section aria-labelledby="platforms-activated-heading" className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 id="platforms-activated-heading" className="text-sm font-semibold uppercase tracking-wide text-muted">
                Ativadas{activatedConfigs.length > 0 ? ` (${activatedConfigs.length})` : ''}
              </h2>
              <span className="h-px flex-1 bg-line" aria-hidden />
            </div>
            {activatedConfigs.length === 0 ? (
              <p className="text-xs text-muted">Nenhuma plataforma ativada ainda — ative uma das disponíveis abaixo.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {activatedConfigs.map((config) => (
                  <PlatformCard
                    key={config.marketplace}
                    config={config}
                    account={accountByMarketplace.get(config.marketplace)}
                    capability={capabilityByMarketplace.get(config.marketplace)}
                    loadingCapabilities={loadingCapabilities}
                  />
                ))}
              </div>
            )}
          </section>

          {availableConfigs.length > 0 ? (
            <section aria-labelledby="platforms-available-heading" className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 id="platforms-available-heading" className="text-sm font-semibold uppercase tracking-wide text-muted">
                  Disponíveis ({availableConfigs.length})
                </h2>
                <span className="h-px flex-1 bg-line" aria-hidden />
              </div>
              <p className="text-xs text-muted">Plataformas com coleta (webScraping) prontas para uso aparecem em "Ativadas"; as demais chegam em breve.</p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <NetworkCard
                  network="awin"
                  description="Conecte uma única vez o seu Publisher ID da Awin e habilite todas as lojas da rede (Casas Bahia, Americanas, KaBuM!, Centauro, Renner e outras) sem repetir a credencial."
                  account={loadingNetworks ? undefined : awinNetwork}
                />
                {availableConfigs.map((config) => (
                  <PlatformCard
                    key={config.marketplace}
                    config={config}
                    account={undefined}
                    capability={capabilityByMarketplace.get(config.marketplace)}
                    loadingCapabilities={loadingCapabilities}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
