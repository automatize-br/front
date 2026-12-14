import { useId, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Footprints,
  Gift,
  Info,
  MoreHorizontal,
  Music2,
  Package,
  PlugZap,
  Plus,
  Search,
  SearchX,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Shirt,
  Sparkles,
  Store,
  Trash2,
  Tv,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import DropdownMenu, { DropdownMenuItem } from '../../../components/ui/DropdownMenu.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import Tooltip from '../../../components/ui/Tooltip.tsx'
import NetworkCard from '../components/NetworkCard.tsx'
import PlatformHelpModal from '../components/PlatformHelpModal.tsx'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { EXTENSION_STORE_URL } from '../../../constants/extension.ts'
import { ML_GUIDE_URL, ML_TUTORIAL_VIDEO_URL } from '../../../constants/guides.ts'
import { planApi } from '../../../services/planApi.ts'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { useAuthenticationStore } from '../../../stores/authenticationStore.ts'
import { formatDate } from '../../../utils/format.ts'
import { PLATFORM_LOGOS } from '../platformLogos.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type {
  IMarketplaceAccountView,
  IMarketplaceApiVerification,
  IMarketplaceApiVerificationItem,
  IPlatformCatalogEntry,
  Marketplace,
  MarketplaceAccountStatus,
  MarketplaceCapability,
} from '../../../types/marketplace.ts'

// ============================================================================
// Plataformas — grade de cards (referência: FRONTEND-MOCK
// "platform-integrations.tsx"): logo + nome + status, com a configuração num
// modal. Segredos nunca são re-exibidos: voltam mascarados (SECRET_MASK) e, se
// reenviados sem mudança, o servidor preserva o valor.
// ============================================================================

const AWIN_DESCRIPTION =
  'Um único Publisher ID para todas as lojas da rede (Casas Bahia, KaBuM!, Centauro e outras).'

function normalizeSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

interface FieldConfig {
  name: string
  label: string
  placeholder?: string
  helper?: string
  tip?: string
  // Link externo de ajuda (ex.: onde gerar a chave da API).
  helpLink?: { label: string; href: string }
  secret?: boolean
  optional?: boolean
  list?: boolean
  maxItems?: number
  section?: string
  // Extraído do link e enviado no save, mas não renderizado como campo
  // (ex.: publisherId da Awin, que pertence à REDE).
  hidden?: boolean
  // Campo de credencial de API ainda não disponível → fica DESATIVADO (EM BREVE).
  comingSoon?: boolean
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
  // Tem API oficial de busca → mostra "Testar API" (wizard Conectar via API).
  apiVerify?: boolean
  // Exige OAuth de USUÁRIO (Mercado Livre): Tag/Código assina o link, mas a
  // BUSCA só funciona depois de autorizar o app (token de usuário).
  oauth?: boolean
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
    // Shopee NÃO usa mais extração por link: a extração pegava o App ID de um
    // link qualquer e confundia o usuário (o ID correto vem da Open API).
    // Fluxo atual: App ID + Senha da API (abaixo) e "Testar API".
    linkExtract: false,
    apiVerify: true,
    icon: ShoppingBag,
    iconClass: 'bg-warning/15 text-warning',
    fields: [
      { name: 'appId', label: 'App ID Shopee', placeholder: 'Insira o App ID', tip: 'Código da sua conta no painel Open API da Shopee.' },
      {
        name: 'apiSecret',
        label: 'Senha API Shopee',
        placeholder: 'Cole a senha gerada em Afiliados → Abrir API',
        secret: true,
        optional: true,
        helper:
          'Habilita a busca de ofertas pela API OFICIAL (sem scraping). Gere em Shopee Afiliados → "Abrir API".',
        helpLink: { label: 'affiliate.shopee.com.br/open_api', href: 'https://affiliate.shopee.com.br/open_api' },
        tip: 'Não é a senha de login da Shopee. Use o botão "Testar API" para validar antes de salvar. Sem ela, a busca cai na coleta por navegador.',
      },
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
    description: 'Conecte o ID de Afiliado e as credenciais da Creators API para buscar ofertas oficiais da Amazon.',
    // A Amazon NÃO tem login por senha nem API key simples para afiliados: a
    // busca oficial usa OAuth2 (Credential ID + Secret) e só funciona para
    // conta elegível. Não usamos extração por link para não prometer um
    // caminho que a Amazon recusa.
    apiVerify: true,
    icon: ShoppingCart,
    iconClass: 'bg-info text-primary',
    info:
      'A Creators API (sucessora da PA-API 5) é o ÚNICO caminho para buscar ofertas da Amazon dentro do app — ' +
      'não existe login por senha nem API key simples para afiliados. Ela usa Credential ID + Credential Secret (OAuth2) ' +
      'e exige conta de associado com aceite final e 10 vendas qualificadas nos últimos 30 dias. ' +
      'Sem essa elegibilidade a Amazon responde 403 (AssociateNotEligible) e fica fora da busca automática.',
    fields: [
      {
        name: 'tag',
        label: 'Id de Afiliado Amazon',
        placeholder: 'Ex: automatize-20',
        helper: 'Sua Tag do Amazon Associados. É ela que identifica seus links (obrigatória).',
        tip: 'Use a Tag da MESMA conta Amazon que criou a credencial da Creators API.',
      },
      {
        name: 'accessKey',
        label: 'Credential ID (Creators API)',
        placeholder: 'Ex: amzn1.application-oa2-client.xxxxxxxx',
        helper:
          'Associates Central → Ferramentas → Creators API → Create Application → Add New Credential. ' +
          'O Credential ID começa com amzn1.application-oa2-client.',
        helpLink: {
          label: 'Documentação da Creators API',
          href: 'https://affiliate-program.amazon.com/creatorsapi/docs',
        },
        tip:
          'Use "Testar API" para validar. Se a conta ainda não tiver 10 vendas em 30 dias, a API responde 403 ' +
          'AssociateNotEligible — não é erro da chave; é a regra de elegibilidade da Amazon.',
        section: 'Credenciais da API (obrigatórias para buscar)',
      },
      {
        name: 'secretKey',
        label: 'Credential Secret (Creators API)',
        placeholder: 'Ex: amzn1.oa2-cs.v1.xxxxxxxx',
        secret: true,
        helper:
          'O Secret aparece UMA única vez, na criação da credencial (começa com amzn1.oa2-cs.v1). ' +
          'Não é a senha da sua conta Amazon.',
        tip:
          'Se o teste retornar invalid_client: confira o Credential ID/Secret e a versão da credencial (Brasil = 3.1, ' +
          'endpoint api.amazon.com). Se a Amazon emitiu um Secret malformado, crie uma nova credencial; não fique ' +
          'regenerando várias seguidas.',
      },
    ],
  },
  {
    marketplace: 'mercadolivre',
    name: 'Mercado Livre',
    description:
      'Conecte sua Tag/Código e autorize a API oficial do Mercado Livre para receber ofertas.',
    linkExtract: true,
    oauth: true,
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
      { name: 'apiKey', label: 'App Key (Affiliate Open API)', placeholder: 'Em breve', optional: true, comingSoon: true, section: 'API de afiliados (busca)' },
      { name: 'apiSecret', label: 'App Secret', placeholder: 'Em breve', secret: true, optional: true, comingSoon: true },
      { name: 'trackingId', label: 'Tracking ID (PID)', placeholder: 'Em breve', optional: true, comingSoon: true },
    ],
  },
  {
    marketplace: 'tiktokshop',
    name: 'TikTok Shop',
    description: 'Gere links de afiliado do TikTok Shop com o seu ID de afiliado. Com a Affiliate Creator API, busque produtos no app.',
    icon: Music2,
    iconClass: 'bg-ink/10 text-ink',
    fields: [
      { name: 'affId', label: 'ID de afiliado (aff_id)', placeholder: 'Insira o seu aff_id', tip: 'Identificador de afiliado do TikTok Shop.' },
      { name: 'appKey', label: 'App Key (Partner Center)', placeholder: 'Ex: 123456', optional: true, section: 'API de afiliados (busca)', tip: 'App Key do seu app no TikTok Partner Center. Ver docs/INTEGRACAO_TIKTOKSHOP.md na API.' },
      { name: 'appSecret', label: 'App Secret', placeholder: 'Cole o App Secret', secret: true, optional: true, tip: 'Nunca compartilhado; fica criptografado.' },
      { name: 'accessToken', label: 'Access Token (criador)', placeholder: 'Cole o token OAuth', secret: true, optional: true, tip: 'Token da autorização do criador. Expira — o refresh é automático com o refresh token.' },
      { name: 'refreshToken', label: 'Refresh Token', placeholder: 'Cole o refresh token', secret: true, optional: true, tip: 'Usado para renovar o access token sem você fazer nada.' },
    ],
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
  ERROR: { label: 'Erro na conexão', variant: 'danger' },
  EXPIRED: { label: 'Expirada', variant: 'warning' },
}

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
    <span
      className={`grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface ${logo ? '' : 'border border-line'}`}
    >
      {logo ? (
        <img src={logo} alt="" aria-hidden className="size-full object-cover" />
      ) : (
        <span className={`grid size-12 place-items-center ${config.iconClass}`}>
          <Icon className="size-5" aria-hidden />
        </span>
      )}
    </span>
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
      {field.comingSoon && (
        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warning">
          Em breve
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

interface PlatformAdminControls {
  active: boolean
  toggling: boolean
  onToggle: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}

interface PlatformCardProps {
  config: PlatformConfig
  account: IMarketplaceAccountView | undefined
  capability: MarketplaceCapability | undefined
  loadingCapabilities?: boolean
  adminControls?: PlatformAdminControls
  /** Plataforma fora do plano do usuário (credenciais/busca/disparo bloqueados). */
  planBlocked?: boolean
}

function PlatformCard({
  config,
  account,
  capability,
  loadingCapabilities = false,
  adminControls,
  planBlocked = false,
}: PlatformCardProps) {
  const queryClient = useQueryClient()
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const mlCaptureLimit = Number(planLimits?.limits?.mlCapturesPerDay ?? 0)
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
  // Resultado do "Testar API" (wizard Conectar via API)
  const [apiCheck, setApiCheck] = useState<IMarketplaceApiVerification | null>(null)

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

  const oauth = useMutation({
    mutationFn: () => marketplaceApi.mercadoLivreOAuthUrl(),
    onSuccess: ({ url, state }) => {
      console.info('[ML:oauth] URL de autorização recebida — redirecionando para o Mercado Livre')
      sessionStorage.setItem('ml_oauth_state', state)
      // Mesma aba: o ML redireciona de volta para /oauth/mercadolivre (front).
      window.location.assign(url)
    },
    onError: (error) => {
      const info = toApiError(error)
      console.error('[ML:oauth] falha ao gerar a URL de autorização', { code: info.code, message: info.message })
      toast.error(info.message)
    },
  })

  const disconnectOAuth = useMutation({
    mutationFn: () => marketplaceApi.disconnectMercadoLivreOAuth(),
    onSuccess: () => {
      invalidate()
      toast.success('Autorização da API do Mercado Livre removida.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const save = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {}
      for (const field of config.fields) {
        // Campos EM BREVE não entram no save (não apagam o que já existe).
        if (field.comingSoon) continue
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
    onSuccess: (saved) => {
      // Ressincroniza com a resposta do servidor: segredos voltam MASCARADOS e,
      // sem isso, o formulário ficava "sujo" (banner de alterações não salvas).
      setValues(initialValues(config, saved))
      setLists(initialLists(config, saved))
      invalidate()
      // MERCADO LIVRE: salvar o passo 1 (Tag/Código) NÃO pode disparar a
      // verificação de API (o ML não tem `searchProducts`; ela sempre falharia
      // com "sem busca por API"). Mantemos o modal aberto para o passo 2.
      if (config.oauth) {
        toast.success('Passo 1 salvo! Agora autorize a API oficial do Mercado Livre (passo 2).')
        return
      }
      // Shopee (busca SÓ pela API): salvar não basta — "Conectada" com credencial
      // incompleta/recusada deixava a automação sem ofertas. Aqui a verificação é
      // AUTOMÁTICA depois de salvar; se falhar, o modal fica aberto com o motivo.
      if (capability?.search === 'api') {
        setApiCheck(null)
        verifyApi.mutate()
        return
      }
      setOpen(false)
      toast.success(`${config.name} salva com sucesso!`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  // "Testar API": valida as credenciais do formulário (antes de salvar) ou as
  // salvas, fazendo uma BUSCA REAL na API oficial do programa de afiliados.
  const verifyApi = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {}
      for (const field of config.fields) {
        if (field.list) continue
        const value = (values[field.name] ?? '').trim()
        if (value) payload[field.name] = value
      }
      if (Object.keys(lists).length > 0) {
        for (const [name, items] of Object.entries(lists)) {
          if (items.length > 0) payload[name] = items
        }
      }
      return marketplaceApi.verifyApi(config.marketplace, Object.keys(payload).length > 0 ? payload : undefined)
    },
    onSuccess: (result) => {
      setApiCheck(result)
      if (result.ok) {
        const avg = result.avgCommissionRate === null ? 'comissão não informada' : `comissão média ${result.avgCommissionRate}%`
        toast.success(`API ativa — ${result.offers} oferta(s), ${avg}.`)
        // Verificação automática pós-salvar: fecha o modal quando a API responde.
        setOpen(false)
        return
      }
      // Amazon: a conta pode ter chaves válidas e ainda não cumprir a regra de
      // elegibilidade (10 vendas/30 dias). Não é erro de preenchimento — o
      // cliente precisa saber que a plataforma fica fora da busca até lá.
      const message = result.error?.message ?? ''
      if (config.marketplace === 'amazon' && /AssociateNotEligible|10 vendas|elegibilidade/i.test(message)) {
        toast.warning(
          'Chaves aceitas, mas a conta ainda não é elegível à Creators API (10 vendas em 30 dias). ' +
            'A Amazon fica fora da busca automática até a Amazon liberar o acesso.',
        )
        setOpen(false)
        return
      }
      // NÃO fecha: o cliente precisa ver o motivo (credencial recusada/incompleta).
      toast.error(result.error?.message ?? 'A API não respondeu como esperado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const test = useMutation({
    mutationFn: () => marketplaceApi.testAccount(config.marketplace),
    onSuccess: (result) => {
      invalidate()
      // ML: a credencial (Tag/Código) pode estar ok e a API oficial pendente.
      // Não dizer "validada" quando a busca ainda vai responder 403.
      if (config.oauth && result.apiAuthorized === false) {
        toast.warning('Conexão salva, mas a API oficial do Mercado Livre ainda não foi autorizada (passo 2).')
        return
      }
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

  const soon = !account && (loadingCapabilities || !capability)
  // Quando a extensão estiver publicada, o botão do modal aponta para a loja;
  // sem a variável, mantém o ZIP de teste.
  const extensionStoreUrl = (import.meta.env.VITE_EXTENSION_STORE_URL ?? '').trim() || EXTENSION_STORE_URL
  // "Conectada" escondia credencial incompleta: na Shopee (busca só por API) o
  // App ID sem a Senha da API deixava o card verde e a automação sem ofertas.
  // OAuth do Mercado Livre pendente: o card NÃO pode dizer só "Conectada" —
  // a busca de ofertas fica bloqueada (403) até o cliente autorizar.
  const oauthPending = Boolean(config.oauth && account && account.apiAuthorized === false)
  const credentialIncomplete = Boolean(
    account && !oauthPending && account.searchReady === false && capability?.search === 'api',
  )
  const status = !account
    ? { label: soon ? 'Em breve' : 'Não conectada', variant: 'neutral' as const }
    : oauthPending
      ? { label: 'Autorização pendente', variant: 'warning' as const }
      : credentialIncomplete
        ? { label: 'Credencial incompleta', variant: 'warning' as const }
        : account.status === 'CONNECTED'
          ? { label: 'Conectada', variant: 'success' as const }
        : account.status === 'ERROR'
          ? { label: 'Erro na conexão', variant: 'warning' as const }
          : account.status === 'EXPIRED'
            ? { label: 'Expirada', variant: 'warning' as const }
            : { label: 'Desconectada', variant: 'neutral' as const }
  const hasMenuItems = Boolean(capability || account || adminControls)
  const hasVisibleFields = config.fields.some((field) => !field.hidden)
  const action = planBlocked ? (
    <a
      href="/planos"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3.5 text-[13px] font-medium text-primary hover:bg-hover"
      title="Plataforma não incluída no seu plano"
    >
      Ver planos
    </a>
  ) : soon ? (
    <Button
      variant="outline"
      className="h-9 px-3.5 text-[13px]"
      disabled
      title={loadingCapabilities ? 'Carregando…' : 'Integração em breve'}
    >
      <Clock className="size-4" aria-hidden />
      {loadingCapabilities ? 'Carregando…' : 'Em breve'}
    </Button>
  ) : !account ? (
    <Button variant="primary" className="h-9 px-3.5 text-[13px]" onClick={openModal}>
      <Plus className="size-4" aria-hidden />
      Conectar
    </Button>
  ) : oauthPending ? (
    <Button
      variant="outline"
      className="h-9 px-3.5 text-[13px] border-warning/60 text-warning hover:bg-warning/10"
      onClick={openModal}
      title="Autorize a API oficial do Mercado Livre para buscar ofertas."
    >
      <AlertTriangle className="size-4" aria-hidden />
      Autorizar API
    </Button>
  ) : account.status === 'CONNECTED' ? (
    <Button variant="outline" className="h-9 px-3.5 text-[13px]" onClick={openModal}>
      <Settings className="size-4" aria-hidden />
      Configurar
    </Button>
  ) : (
    <Button
      variant="outline"
      className="h-9 px-3.5 text-[13px] border-warning/60 text-warning hover:bg-warning/10"
      onClick={openModal}
    >
      <AlertTriangle className="size-4" aria-hidden />
      Corrigir conexão
    </Button>
  )

  return (
    <Card className={`relative flex min-w-0 flex-col gap-3 p-4 ${adminControls && !adminControls.active ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <PlatformLogo config={config} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 truncate text-[15px] font-bold text-ink">{config.name}</h3>
            {adminControls && !adminControls.active ? (
              <Badge variant="neutral" className="shrink-0">
                Oculta
              </Badge>
            ) : null}
            {planBlocked ? (
              <Badge variant="warning" className="shrink-0" title="Não incluída no seu plano atual">
                Plano atual
              </Badge>
            ) : null}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">{config.description}</p>
          {oauthPending ? (
            <p className="mt-1 text-[12px] font-medium text-warning">
              Busca de ofertas bloqueada — autorize a API oficial.
            </p>
          ) : null}
          {planBlocked ? (
            <p className="mt-1 text-[12px] font-medium text-warning">
              Não incluída no seu plano — conecte disponível nos planos superiores.
            </p>
          ) : null}
        </div>

        {hasMenuItems ? (
          <DropdownMenu
            align="end"
            trigger={(props) => (
              <button
                type="button"
                {...props}
                aria-label={`Mais opções de ${config.name}`}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </button>
            )}
          >
            {capability ? (
              <DropdownMenuItem icon={Info} onClick={() => setHelpOpen(true)}>
                Ver detalhes
              </DropdownMenuItem>
            ) : null}
            {account ? (
              <DropdownMenuItem icon={PlugZap} disabled={test.isPending} onClick={() => test.mutate()}>
                Verificar conexão
              </DropdownMenuItem>
            ) : null}
          </DropdownMenu>
        ) : null}
      </div>

      {/* ADMIN: visibilidade para os usuários + ordem (subir/descer).
          Visível de propósito: o controle ficava só no menu "⋮" e "desaparecia". */}
      {adminControls ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line bg-canvas/60 px-3 py-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Admin</p>
            <p className="truncate text-[12px] font-medium text-ink">
              {adminControls.active ? 'Visível para os usuários' : 'Oculta para os usuários'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={`Mover ${config.name} para cima`}
              title="Mover para cima"
              disabled={!adminControls.onMoveUp}
              onClick={adminControls.onMoveUp}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronUp className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Mover ${config.name} para baixo`}
              title="Mover para baixo"
              disabled={!adminControls.onMoveDown}
              onClick={adminControls.onMoveDown}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronDown className="size-4" aria-hidden />
            </button>
            <Toggle
              checked={adminControls.active}
              disabled={adminControls.toggling}
              onChange={adminControls.onToggle}
              label={`Mostrar ${config.name} para os usuários`}
              title={adminControls.active ? 'Desativar (some para os usuários)' : 'Ativar (aparece para os usuários)'}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
        <Badge
          variant={status.variant}
          className="shrink-0 whitespace-nowrap"
          title={account?.lastTestAt ? `Verificada em ${formatDate(account.lastTestAt)}` : undefined}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {status.label}
        </Badge>
        {action}
      </div>

      <Modal
        open={open}
        title={account ? `Configurar ${config.name}` : `Conectar ${config.name}`}
        description="Seus dados ficam protegidos — campos secretos não são exibidos de novo após salvar."
        onClose={() => setOpen(false)}
        className="overflow-x-hidden"
      >
        <div className="space-y-5">
          {config.info && (
            <div className="flex items-start gap-2 rounded-lg bg-info px-3 py-2 text-xs leading-relaxed text-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p>{config.info}</p>
            </div>
          )}

          {config.linkExtract && (
            <div className="rounded-xl border border-line bg-canvas p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">Cole um link com a sua afiliação</p>
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                  Obrigatório
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {config.linkExtractHint ?? (
                  <>
                    Cole um link de produto <strong>que já tenha a sua afiliação</strong> nesta plataforma e clique em{' '}
                    <strong>Extrair</strong> — preenchemos os dados sozinhos. <strong>Só o link já basta</strong> para gerar
                    seus links de afiliado; as chaves de API abaixo são <strong>opcionais</strong> (importar produtos/feed).
                  </>
                )}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  aria-label="Link do produto com a sua afiliação"
                  className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:flex-1"
                  placeholder="https://..."
                  autoComplete="off"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  value={extractLink}
                  onChange={(event) => setExtractLink(event.target.value)}
                />
                <Button
                  variant={extractLink.trim() ? 'primary' : 'outline'}
                  loading={extract.isPending}
                  disabled={!extractLink.trim()}
                  className="w-full sm:w-auto"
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

          {hasVisibleFields ? (
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Dados da conta</p>
          ) : null}

          {config.fields.map((field) => {
            if (field.hidden) return null
            const sectionDivider = field.section ? (
              <div key={`${field.name}-divider`} className="flex items-center gap-3 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                <span className="h-px flex-1 bg-line" aria-hidden />
                {field.section}
                {field.comingSoon ? ' · EM BREVE' : ''}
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
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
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
                          className="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-danger/5 hover:text-danger"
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
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-info"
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
            // App ID é a "API key": sempre editável (vem do link só como sugestão).
            // Só campos de SEGREDO/derivados ficam travados até "editar manualmente".
            const lockable = config.linkExtract && !field.optional && field.name !== 'appId'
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
                      className="mb-1.5 min-h-8 px-1 text-xs font-medium text-primary hover:underline"
                      onClick={() => setUnlockedFields((current) => ({ ...current, [field.name]: !current[field.name] }))}
                    >
                      {locked ? 'editar manualmente' : 'voltar a usar o link'}
                    </button>
                  )}
                </div>
                <InputField
                  id={inputId}
                  disabled={field.comingSoon}
                  placeholder={field.placeholder}
                  hint={
                    field.comingSoon
                      ? 'Em breve — indisponível no momento'
                      : locked
                        ? fromLink
                          ? 'Preenchido pelo link ✓'
                          : (values[field.name] ?? '').trim()
                            ? undefined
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
                  // Bloqueia o AUTOFILL do navegador nos campos de credencial
                  // (o gerenciador de senhas preenchia e-mail/senha do usuário).
                  autoComplete={field.secret ? 'new-password' : 'off'}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  // Campos do link ficam read-only (legível/copiável) até destravar
                  readOnly={locked}
                  value={values[field.name] ?? ''}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                />
                {field.helpLink && (
                  <a
                    href={field.helpLink.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline"
                  >
                    Onde encontro? {field.helpLink.label} ↗
                  </a>
                )}
              </div>
            )
          })}

          {config.oauth && (
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">Mercado Livre: 2 passos obrigatórios</p>
                <Badge variant={account?.apiAuthorized ? 'success' : 'warning'}>
                  {!account ? 'Passo 1 pendente' : account.apiAuthorized ? 'API autorizada' : 'Autorização pendente'}
                </Badge>
              </div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-ink">
                <li>
                  <strong>Conectar sua conta de afiliado</strong> (Tag + Código) — é o que assina os seus links.
                </li>
                <li>
                  <strong>Autorizar a API oficial do Mercado Livre</strong> — o ML exige que cada conta autorize o
                  aplicativo. Sem essa autorização a busca responde <strong>403</strong> e{' '}
                  <strong>nenhuma oferta do Mercado Livre é encontrada</strong>.
                </li>
              </ol>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Use a conta <strong>administradora</strong> do Mercado Livre. Você será levado ao site do ML, autoriza o
                acesso e volta para cá automaticamente. A autorização é por cliente e pode ser refeita quando quiser.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant={account?.apiAuthorized ? 'outline' : 'primary'}
                  loading={oauth.isPending}
                  disabled={!account || oauth.isPending}
                  title={!account ? 'Salve a Tag/Código primeiro (passo 1).' : undefined}
                  onClick={() => oauth.mutate()}
                >
                  {account?.apiAuthorized ? 'Reautorizar API oficial' : 'Autorizar API oficial'}
                </Button>
                {account?.apiAuthorized ? (
                  <Button
                    variant="ghost"
                    loading={disconnectOAuth.isPending}
                    onClick={() => disconnectOAuth.mutate()}
                  >
                    Remover autorização
                  </Button>
                ) : null}
              </div>
              {!account ? (
                <p className="mt-2 text-[11px] font-medium text-warning">
                  Passo 1 pendente: salve a Tag e o Código para liberar a autorização.
                </p>
              ) : null}
            </div>
          )}

          {config.marketplace === 'mercadolivre' && (
            <details className="rounded-xl border border-line-strong bg-surface p-3.5">
              <summary className="cursor-pointer text-sm font-semibold text-ink">
                Captura assistida (extensão do navegador)
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                A API do Mercado Livre não libera o preço de anúncios de terceiros. Com a extensão conectada, a
                coleta roda sozinha enquanto o navegador estiver aberto: ela lê os produtos do ML já logado e
                envia para a Vupia, que usa os preços nas suas ofertas automáticas. Você não precisa abrir
                produto por produto.
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-warning">
                O Mercado Livre restringe consultas automatizadas pela própria plataforma. Para manter o serviço
                estável e evitar bloqueios, a captura do ML é feita em <strong>lotes</strong>, respeitando o limite diário do seu plano
                {mlCaptureLimit > 0 ? (
                  <> (seu plano permite até <strong>{mlCaptureLimit} capturas por dia</strong>)</>
                ) : null}.
                Shopee, Amazon e AliExpress continuam automáticos.
              </p>
              {extensionStoreUrl ? (
                <a
                  href={extensionStoreUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Instalar extensão ↗
                </a>
              ) : (
                <a
                  href="/downloads/vupia-extensao-mercadolivre.zip"
                  download
                  className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Baixar extensão (.zip) ↓
                </a>
              )}
              <a
                href="/instalar-extensao.html"
                target="_blank"
                rel="noreferrer"
                className="mt-2 ml-3 inline-block text-xs font-medium text-primary hover:underline"
              >
                Como instalar (passo a passo)
              </a>
              <a
                href={ML_TUTORIAL_VIDEO_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-2 ml-3 inline-block text-xs font-semibold text-primary hover:underline"
              >
                Tutorial em vídeo: como configurar o Mercado Livre ↗
              </a>
              <a
                href={ML_GUIDE_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-2 ml-3 inline-block text-xs font-semibold text-primary hover:underline"
              >
                Guia completo do Mercado Livre ↗
              </a>
              <a
                href="/privacidade-extensao.html"
                target="_blank"
                rel="noreferrer"
                className="mt-2 ml-3 inline-block text-xs font-medium text-muted hover:underline"
              >
                Política de privacidade
              </a>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-muted">
                <li>Descompacte o arquivo.</li>
                <li>Abra <code>chrome://extensions</code> e ative o “Modo do desenvolvedor”.</li>
                <li>Clique em “Carregar sem compactação” e selecione a pasta.</li>
                <li>Entre com sua conta Vupia e clique em “Enviar para Vupia” no produto.</li>
              </ol>
            </details>
          )}

        </div>

        <div className="sticky -bottom-6 -mx-6 -mb-6 mt-6 border-t border-line bg-surface px-6 py-4">
          {account && isDirty ? (
            <p className="mb-2 text-xs text-muted sm:text-right">Há alterações não salvas — salve antes de verificar.</p>
          ) : null}
          {account && config.oauth ? (
            <p className="mb-2 text-xs text-muted">
              A Tag/Código do Mercado Livre ficam salvas. Para revogar o acesso da API, use “Remover autorização”.
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {account && !config.oauth ? (
              !confirmDisconnect ? (
                <Button
                  variant="ghost"
                  className="w-full text-danger hover:bg-danger/5 sm:w-auto"
                  onClick={() => setConfirmDisconnect(true)}
                >
                  Desconectar
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setConfirmDisconnect(false)}>
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    className="w-full sm:w-auto"
                    loading={disconnect.isPending}
                    onClick={() => disconnect.mutate()}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Confirmar
                  </Button>
                </div>
              )
            ) : null}

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {config.apiVerify && (
                <Button
                  variant="outline"
                  loading={verifyApi.isPending}
                  onClick={() => verifyApi.mutate()}
                  title="Faz uma busca real na API oficial com as credenciais do formulário."
                >
                  <Sparkles className="size-4" aria-hidden />
                  Testar API
                </Button>
              )}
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
        </div>

        {apiCheck && (
          <div
            className={`mt-4 rounded-lg border p-3 text-sm ${
              apiCheck.ok
                ? 'border-success/40 bg-success/10 text-success'
                : 'border-danger/40 bg-danger/10 text-danger'
            }`}
          >
            {apiCheck.ok ? (
              <>
                <p className="font-semibold">API ativa</p>
                <p className="mt-1">
                  {apiCheck.offers} oferta(s) retornada(s)
                  {apiCheck.avgCommissionRate === null ? '' : ` · comissão média ${apiCheck.avgCommissionRate}%`}
                </p>
                {apiCheck.sample.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-xs opacity-90">
                    {apiCheck.sample.slice(0, 3).map((item: IMarketplaceApiVerificationItem, index: number) => (
                      <li key={`${item.title ?? 'oferta'}-${index}`}>
                        {(item.title ?? 'Sem título').slice(0, 70)}
                        {item.commissionRate === null ? '' : ` — ${item.commissionRate}%`}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p className="font-semibold">Não foi possível validar a API</p>
                <p className="mt-1">{apiCheck.error?.message ?? 'Verifique as credenciais e tente novamente.'}</p>
                {apiCheck.error?.code === 'SEARCH_CREDENTIALS_MISSING' && (
                  <p className="mt-1 text-xs">
                    Gere o <strong>App ID</strong> e a <strong>Senha da API</strong> em{' '}
                    <a
                      href="https://affiliate.shopee.com.br/open_api"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="font-medium underline"
                    >
                      affiliate.shopee.com.br/open_api
                    </a>
                    .
                  </p>
                )}
              </>
            )}
          </div>
        )}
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
  const user = useAuthenticationStore((state) => state.user)
  const isAdmin = user?.level === 'admin'
  const queryClient = useQueryClient()
  // Plataformas incluídas no plano (vazio/ausente = todas) — bloqueio é só de
  // AÇÃO (credenciais/busca/disparo); a plataforma continua visível.
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  const allowedFromPlan = useMemo(() => {
    const list = planLimits?.marketplaces
    return Array.isArray(list) && list.length > 0 ? new Set(list) : null
  }, [planLimits])
  const planBlocked = (marketplace: string) => allowedFromPlan !== null && !allowedFromPlan.has(marketplace)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'connected' | 'disconnected'>('all')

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
  // Catálogo: o ADMIN controla visibilidade + ordem; o USUÁRIO vê só as ativas.
  const { data: catalog } = useQuery({
    queryKey: ['platforms', 'catalog'],
    queryFn: marketplaceApi.platformCatalog,
  })
  const { data: adminCatalog } = useQuery({
    queryKey: ['admin', 'platforms'],
    queryFn: adminApi.platformCatalog,
    enabled: isAdmin,
  })

  const capabilityByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, MarketplaceCapability>()
    for (const capability of capabilities ?? []) map.set(capability.marketplace, capability)
    return map
  }, [capabilities])

  const awinNetwork = (networks ?? []).find((network) => network.network === 'awin')

  const accountByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, IMarketplaceAccountView>()
    for (const account of accounts ?? []) map.set(account.marketplace, account)
    return map
  }, [accounts])

  const catalogEntries: IPlatformCatalogEntry[] | undefined = isAdmin ? adminCatalog : catalog
  const catalogByMarketplace = useMemo(() => {
    const map = new Map<Marketplace, IPlatformCatalogEntry>()
    for (const entry of catalogEntries ?? []) map.set(entry.marketplace, entry)
    return map
  }, [catalogEntries])

  // Ordem exibida = `position` do catálogo. Sem catálogo (carregando) → ordem base.
  const orderedConfigs = useMemo(() => {
    if (!catalogEntries) return [...PLATFORM_CONFIGS]
    const configByMarketplace = new Map(PLATFORM_CONFIGS.map((config) => [config.marketplace, config]))
    const result: PlatformConfig[] = []
    for (const entry of [...catalogEntries].sort((a, b) => a.position - b.position)) {
      if (!isAdmin && !entry.active) continue
      const config = configByMarketplace.get(entry.marketplace)
      if (config) result.push(config)
    }
    // Admin: inclui configs ainda SEM entrada no catálogo. Usuário: NUNCA — as
    // ausentes do catálogo ATIVO são justamente as DESATIVADAS (não devem aparecer).
    if (isAdmin) {
      const known = new Set(catalogEntries.map((entry) => entry.marketplace))
      for (const config of PLATFORM_CONFIGS) if (!known.has(config.marketplace)) result.push(config)
    }
    return result
  }, [catalogEntries, isAdmin])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['platforms'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'platforms'] })
  }
  function onError(error: unknown) {
    toast.error(toApiError(error).message)
  }

  // ADMIN: ativa/desativa (some da lista dos usuários) e reordena (subir/descer).
  const setActive = useMutation({
    mutationFn: ({ marketplace, active }: { marketplace: Marketplace; active: boolean }) =>
      adminApi.setPlatformActive(marketplace, active),
    onSuccess: (entry) => {
      invalidate()
      toast.success(`${MARKETPLACE_LABELS[entry.marketplace]} ${entry.active ? 'ativada' : 'desativada'}.`)
    },
    onError,
  })
  const reorder = useMutation({
    mutationFn: (order: Marketplace[]) => adminApi.reorderPlatforms(order),
    onSuccess: () => invalidate(),
    onError,
  })

  function move(marketplace: Marketplace, direction: -1 | 1) {
    const order = orderedConfigs.map((config) => config.marketplace)
    const index = order.indexOf(marketplace)
    const target = index + direction
    const current = order[index]
    const swapped = order[target]
    if (index < 0 || target < 0 || target >= order.length || current === undefined || swapped === undefined) return
    order[index] = swapped
    order[target] = current
    reorder.mutate(order)
  }

  const awinConnected = awinNetwork?.status === 'CONNECTED'
  const totalCount = orderedConfigs.length + 1
  const connectedCount =
    (awinConnected ? 1 : 0) +
    orderedConfigs.filter((config) => accountByMarketplace.get(config.marketplace)?.status === 'CONNECTED').length
  const disconnectedCount = totalCount - connectedCount
  const search = normalizeSearch(query.trim())
  const matchesSearch = (name: string, description: string) =>
    !search || normalizeSearch(`${name} ${description}`).includes(search)
  const showAwin =
    matchesSearch('Rede Awin', AWIN_DESCRIPTION) &&
    (filter === 'all' || (filter === 'connected' ? awinConnected : !awinConnected))
  const filteredConfigs = orderedConfigs.filter((config) => {
    if (!matchesSearch(config.name, config.description)) return false
    const connected = accountByMarketplace.get(config.marketplace)?.status === 'CONNECTED'
    if (filter === 'connected') return connected
    if (filter === 'disconnected') return !connected
    return true
  })
  const hasResults = showAwin || filteredConfigs.length > 0

  const firstMarketplace = orderedConfigs[0]?.marketplace
  const lastMarketplace = orderedConfigs[orderedConfigs.length - 1]?.marketplace

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Plataformas</h1>
        <p className="mt-1 text-sm text-muted">
          Conecte suas contas de afiliado e acompanhe o status das integrações.
        </p>
      </div>

      {isAdmin ? (
        <div className="flex items-start gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Você é <strong className="text-ink">admin</strong>: cada card tem o painel <strong className="text-ink">Admin</strong>{' '}
            com o interruptor que <strong className="text-ink">ativa/desativa a plataforma para os usuários</strong> (desativada
            não aparece para ninguém) e as setas de ordem.
          </span>
        </div>
      ) : null}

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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <InputField
            aria-label="Buscar plataforma"
            placeholder="Buscar plataforma..."
            icon={<Search className="size-4" aria-hidden />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:flex-nowrap">
          {(
            [
              { value: 'all', label: `Todas (${totalCount})` },
              { value: 'connected', label: `Conectadas (${connectedCount})` },
              { value: 'disconnected', label: `Não conectadas (${disconnectedCount})` },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                filter === option.value
                  ? 'border-primary bg-primary text-white'
                  : 'border-line-strong text-muted hover:border-primary/50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 pb-8 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div key={index} className="h-36 animate-pulse rounded-xl bg-hover" />
          ))}
        </div>
      ) : !hasResults ? (
        <Card className="p-8 text-center">
          <SearchX className="mx-auto size-6 text-muted" aria-hidden />
          <h2 className="mt-2 text-sm font-semibold text-ink">Nenhuma plataforma encontrada</h2>
          <p className="mt-1 text-xs text-muted">Tente outro nome ou limpe os filtros.</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
          >
            Limpar filtros
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 pb-8 sm:grid-cols-2 xl:grid-cols-3">
          {showAwin ? (
            <NetworkCard
              network="awin"
              description={AWIN_DESCRIPTION}
              account={loadingNetworks ? undefined : awinNetwork}
            />
          ) : null}
          {filteredConfigs.map((config) => {
            const entry = catalogByMarketplace.get(config.marketplace)
            const controls: PlatformAdminControls | undefined =
              isAdmin && entry
                ? {
                    active: entry.active,
                    toggling: setActive.isPending && setActive.variables?.marketplace === config.marketplace,
                    onToggle: () => setActive.mutate({ marketplace: config.marketplace, active: !entry.active }),
                    ...(config.marketplace !== firstMarketplace ? { onMoveUp: () => move(config.marketplace, -1) } : {}),
                    ...(config.marketplace !== lastMarketplace ? { onMoveDown: () => move(config.marketplace, 1) } : {}),
                  }
                : undefined
            return (
              <PlatformCard
                key={config.marketplace}
                config={config}
                account={accountByMarketplace.get(config.marketplace)}
                capability={capabilityByMarketplace.get(config.marketplace)}
                loadingCapabilities={loadingCapabilities}
                planBlocked={planBlocked(config.marketplace)}
                {...(controls ? { adminControls: controls } : {})}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
