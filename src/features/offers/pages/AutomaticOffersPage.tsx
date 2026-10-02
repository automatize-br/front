import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Package, Sparkles, Wand2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Slider from '../../../components/ui/Slider.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { automationApi } from '../../../services/automationApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { productApi, segmentApi } from '../../../services/productApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { IOfferFilters, OfferOrderBy, OfferSelectionMode } from '../../../types/automation.ts'

// ============================================================================
// Ofertas automáticas — cria uma automação por FILTROS de oferta + agenda.
// Chama POST /automations (a regra aparece em /automations). Preços em CENTAVOS.
// ============================================================================

const TZ = 'America/Sao_Paulo'
const DAYS = [
  { value: 'mon', label: 'Seg' },
  { value: 'tue', label: 'Ter' },
  { value: 'wed', label: 'Qua' },
  { value: 'thu', label: 'Qui' },
  { value: 'fri', label: 'Sex' },
  { value: 'sat', label: 'Sáb' },
  { value: 'sun', label: 'Dom' },
] as const

const MODES: { value: OfferSelectionMode; label: string }[] = [
  { value: 'recent', label: 'Catálogo recente' },
  { value: 'filters', label: 'Filtros de oferta' },
]

const ORDER_BY: { value: OfferOrderBy; label: string }[] = [
  { value: 'commission_value', label: 'Maior comissão (R$)' },
  { value: 'commission_rate', label: 'Maior comissão (%)' },
  { value: 'lowest_price', label: 'Menor preço' },
  { value: 'discount', label: 'Maior desconto' },
]

const ZERO_DISTRIBUTION = Object.fromEntries(MARKETPLACES.map((m) => [m, 0])) as Record<Marketplace, number>

function parseMoney(raw: string): { text: string; cents: number | undefined } {
  const digits = raw.replace(/\D/g, '').slice(0, 9)
  if (!digits) return { text: '', cents: undefined }
  return { text: formatBRL(Number(digits)), cents: Number(digits) }
}

export default function AutomaticOffersPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [name, setName] = useState('Ofertas automáticas')
  const [mode, setMode] = useState<OfferSelectionMode>('filters')
  const [orderBy, setOrderBy] = useState<OfferOrderBy>('commission_value')
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>([])
  const [segmentIds, setSegmentIds] = useState<string[]>([])
  const [minPriceText, setMinPriceText] = useState('')
  const [maxPriceText, setMaxPriceText] = useState('')
  const [minCommission, setMinCommission] = useState(0)
  const [minDiscount, setMinDiscount] = useState(0)

  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('22:00')
  const [minInterval, setMinInterval] = useState(40)
  const [maxInterval, setMaxInterval] = useState(70)
  const [minProducts, setMinProducts] = useState(1)
  const [maxProducts, setMaxProducts] = useState(3)
  const [dailyPerGroup, setDailyPerGroup] = useState(5)
  const [days, setDays] = useState<string[]>([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [avoidRepeatDays, setAvoidRepeatDays] = useState<'' | '1' | '7' | '30'>('7')

  const [accountId, setAccountId] = useState('')
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [templateId, setTemplateId] = useState('')
  const [useAi, setUseAi] = useState(false)

  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: groups } = useQuery({ queryKey: ['groups', 'offers-auto'], queryFn: () => groupApi.list({ limit: 100 }) })
  const { data: segments } = useQuery({ queryKey: ['segments'], queryFn: segmentApi.getAll })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''
  const accountGroups = (groups?.items ?? []).filter(
    (group) => group.whatsappAccountId === effectiveAccount && group.sendOffers && group.status === 'ACTIVE',
  )

  const minPrice = parseMoney(minPriceText).cents
  const maxPrice = parseMoney(maxPriceText).cents
  const filters: IOfferFilters = {
    ...(marketplaces.length ? { marketplaces } : {}),
    ...(segmentIds.length ? { segmentIds } : {}),
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
    ...(minCommission > 0 ? { minCommissionPercent: minCommission } : {}),
    ...(minDiscount > 0 ? { minDiscount } : {}),
  }

  const { data: preview, isLoading: previewLoading, isError: previewError, refetch: refetchPreview } = useQuery({
    queryKey: ['products', 'offers-auto-preview', filters],
    enabled: mode === 'filters',
    queryFn: () =>
      productApi.getAll({
        limit: 6,
        ...(marketplaces.length ? { marketplace: marketplaces[0] } : {}),
        ...(segmentIds.length ? { segmentId: segmentIds[0] } : {}),
        ...(minPrice !== undefined ? { minPrice } : {}),
        ...(maxPrice !== undefined ? { maxPrice } : {}),
        ...(minCommission > 0 ? { minCommissionPercent: minCommission } : {}),
        ...(minDiscount > 0 ? { minDiscount } : {}),
      }),
  })

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
  }

  const create = useMutation({
    mutationFn: () =>
      automationApi.createRule({
        name,
        enabled: true,
        timezone: TZ,
        startTime,
        endTime,
        minIntervalMinutes: minInterval,
        maxIntervalMinutes: maxInterval,
        minProductsPerExecution: minProducts,
        maxProductsPerExecution: maxProducts,
        marketplaceDistribution: ZERO_DISTRIBUTION,
        offerSelection: {
          mode,
          orderBy,
          ...(mode === 'filters' ? { filters } : {}),
        },
        schedule: {
          ...(days.length ? { daysOfWeek: days } : {}),
          dailyPerGroup,
          startDate: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : null,
          endDate: endDate ? new Date(`${endDate}T00:00:00Z`).toISOString() : null,
          ...(avoidRepeatDays ? { avoidRepeatDays: Number(avoidRepeatDays) as 1 | 7 | 30 } : {}),
        },
        whatsappAccountId: effectiveAccount || null,
        groupIds,
        templateId: templateId || null,
        useAi,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
      toast.success('Automação criada! Veja em Automações.')
      navigate('/automations')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const validationError =
    name.trim().length < 1
      ? 'Informe um nome para a programação.'
      : startTime >= endTime
        ? 'O horário de início deve ser antes do fim.'
        : minInterval > maxInterval
          ? 'O intervalo mínimo não pode ser maior que o máximo.'
          : minProducts > maxProducts
            ? 'Os produtos mínimos não podem ser maiores que os máximos.'
            : minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice
              ? 'O preço mínimo não pode ser maior que o máximo.'
              : dailyPerGroup < 1 || dailyPerGroup > 30
                ? 'Ofertas por dia, por grupo, deve ser entre 1 e 30.'
                : null

  const missing =
    connected.length === 0
      ? 'Conecte uma instância WhatsApp primeiro.'
      : accountGroups.length === 0
        ? 'Nenhum grupo com "Enviar Ofertas" ativo nesta conta.'
        : groupIds.length === 0
          ? 'Selecione ao menos um grupo de destino.'
          : null

  const blocking = validationError ?? missing

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-ink">Ofertas automáticas</h1>
        <p className="mt-1 text-sm text-muted">Escolha as ofertas e programe os envios. A Vupia cuida do resto.</p>
      </div>

      {/* Card 1 — ofertas */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles className="size-4 text-primary" aria-hidden />
          Escolha suas ofertas
        </h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Select
            label="Origem das ofertas"
            value={mode}
            onChange={(event) => setMode(event.target.value as OfferSelectionMode)}
            options={MODES}
          />
          <Select
            label="Priorizar"
            value={orderBy}
            onChange={(event) => setOrderBy(event.target.value as OfferOrderBy)}
            options={ORDER_BY}
          />
        </div>

        {mode === 'filters' && (
          <>
            <div className="mt-4">
              <p className="mb-1.5 text-sm font-medium text-ink">Plataformas</p>
              <div className="flex flex-wrap gap-1.5">
                {MARKETPLACES.map((marketplace) => (
                  <button
                    key={marketplace}
                    type="button"
                    onClick={() => setMarketplaces((current) => toggle(current, marketplace))}
                    aria-pressed={marketplaces.includes(marketplace)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      marketplaces.includes(marketplace)
                        ? 'border-primary bg-primary text-white'
                        : 'border-line-strong text-muted hover:border-primary/50'
                    }`}
                  >
                    {MARKETPLACE_LABELS[marketplace]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <InputField
                label="Preço mínimo"
                placeholder="R$ 0,00"
                inputMode="numeric"
                value={minPriceText}
                onChange={(event) => setMinPriceText(parseMoney(event.target.value).text)}
              />
              <InputField
                label="Preço máximo"
                placeholder="Sem limite"
                inputMode="numeric"
                value={maxPriceText}
                onChange={(event) => setMaxPriceText(parseMoney(event.target.value).text)}
              />
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">Comissão mínima</span>
                  <span className="text-muted">{minCommission > 0 ? `${minCommission}%` : 'Sem mínimo'}</span>
                </div>
                <Slider min={0} max={100} step={1} value={minCommission} aria-label="Comissão mínima" onChange={setMinCommission} />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">Desconto mínimo</span>
                  <span className="text-muted">{minDiscount > 0 ? `${minDiscount}%` : 'Sem mínimo'}</span>
                </div>
                <Slider min={0} max={100} step={1} value={minDiscount} aria-label="Desconto mínimo" onChange={setMinDiscount} />
              </div>
            </div>

            {(segments ?? []).length > 0 && (
              <div className="mt-4">
                <p className="mb-1.5 text-sm font-medium text-ink">Segmentos</p>
                <div className="flex flex-wrap gap-1.5">
                  {(segments ?? []).map((segment) => (
                    <button
                      key={segment.segmentId}
                      type="button"
                      onClick={() => setSegmentIds((current) => toggle(current, segment.segmentId))}
                      aria-pressed={segmentIds.includes(segment.segmentId)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        segmentIds.includes(segment.segmentId)
                          ? 'border-primary bg-primary text-white'
                          : 'border-line-strong text-muted hover:border-primary/50'
                      }`}
                    >
                      {segment.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 rounded-xl bg-canvas p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Ofertas que combinam {preview ? `(${preview.total})` : ''}
              </p>
              {previewError ? (
                <div className="flex items-center gap-2 text-sm text-muted">
                  <span>Não foi possível carregar a prévia.</span>
                  <Button variant="ghost" className="h-7 px-2" onClick={() => void refetchPreview()}>
                    Tentar novamente
                  </Button>
                </div>
              ) : previewLoading ? (
                <Skeleton className="h-20" />
              ) : (preview?.items ?? []).length === 0 ? (
                <p className="text-sm text-muted">Nenhuma oferta corresponde aos filtros.</p>
              ) : (
                <>
                  <ul className="space-y-1.5">
                    {(preview?.items ?? []).map((product) => (
                      <li key={product.productId} className="flex items-center justify-between gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate text-ink">{product.title}</span>
                        <Badge variant="neutral">{MARKETPLACE_LABELS[product.marketplace]}</Badge>
                        {product.currentPrice !== null && <b className="text-ink">{formatBRL(product.currentPrice)}</b>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-muted">
                    Prévia aproximada (usa o 1º marketplace/segmento selecionado).
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </Card>

      {/* Card 2 — agenda */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Wand2 className="size-4 text-primary" aria-hidden />
          Programe os envios
        </h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InputField label="Nome da programação" value={name} onChange={(event) => setName(event.target.value)} />
          <InputField label="Início (HH:MM)" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
          <InputField label="Fim (HH:MM)" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
          <InputField
            label="Intervalo mínimo (min)"
            type="number"
            value={String(minInterval)}
            onChange={(event) => setMinInterval(Number(event.target.value) || 1)}
          />
          <InputField
            label="Intervalo máximo (min)"
            type="number"
            value={String(maxInterval)}
            onChange={(event) => setMaxInterval(Number(event.target.value) || 1)}
          />
          <InputField
            label="Ofertas por dia, por grupo"
            type="number"
            value={String(dailyPerGroup)}
            onChange={(event) => setDailyPerGroup(Number(event.target.value) || 1)}
          />
          <InputField
            label="Produtos por leva (mín)"
            type="number"
            value={String(minProducts)}
            onChange={(event) => setMinProducts(Number(event.target.value) || 1)}
          />
          <InputField
            label="Produtos por leva (máx)"
            type="number"
            value={String(maxProducts)}
            onChange={(event) => setMaxProducts(Number(event.target.value) || 1)}
          />
          <Select
            label="Evitar repetidos"
            value={avoidRepeatDays}
            onChange={(event) => setAvoidRepeatDays(event.target.value as '' | '1' | '7' | '30')}
            options={[
              { value: '', label: 'Não evitar' },
              { value: '1', label: '1 dia' },
              { value: '7', label: '7 dias' },
              { value: '30', label: '30 dias' },
            ]}
          />
          <InputField label="Começar em" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          <InputField label="Término" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>

        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Dias da semana</p>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((day) => (
              <button
                key={day.value}
                type="button"
                onClick={() => setDays((current) => toggle(current, day.value))}
                aria-pressed={days.includes(day.value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  days.includes(day.value)
                    ? 'border-primary bg-primary text-white'
                    : 'border-line-strong text-muted hover:border-primary/50'
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Sem seleção = todos os dias.</p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Select
            label="Conta de envio"
            value={effectiveAccount}
            onChange={(event) => {
              setAccountId(event.target.value)
              setGroupIds([])
            }}
            options={[
              { value: '', label: 'Primeira conta conectada' },
              ...connected.map((account) => ({
                value: account.whatsappAccountId,
                label: account.displayName || account.instanceName,
              })),
            ]}
          />
          <Select
            label="Template"
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
            options={[
              { value: '', label: 'Automático (por plataforma)' },
              ...(templates ?? []).filter((t) => t.active).map((template) => ({ value: template.templateId, label: template.name })),
            ]}
          />
        </div>

        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Grupos de destino</p>
          {accountGroups.length === 0 ? (
            <p className="text-sm text-muted">Nenhum grupo com "Enviar Ofertas" ativo nesta conta.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {accountGroups.map((group) => (
                <button
                  key={group.groupId}
                  type="button"
                  onClick={() => setGroupIds((current) => toggle(current, group.groupId))}
                  aria-pressed={groupIds.includes(group.groupId)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    groupIds.includes(group.groupId)
                      ? 'border-primary bg-primary text-white'
                      : 'border-line-strong text-muted hover:border-primary/50'
                  }`}
                >
                  {group.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Toggle checked={useAi} onChange={setUseAi} label="Aprimorar a mensagem automaticamente" />
          <span className="text-sm text-ink" aria-hidden="true">Aprimorar a mensagem automaticamente</span>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {blocking ? (
          <p className="flex items-center gap-2 text-sm text-warning">
            <Package className="size-4" aria-hidden />
            {blocking}
          </p>
        ) : (
          <span className="text-sm text-muted">A automação começa ativa dentro da janela configurada.</span>
        )}
        <Button loading={create.isPending} disabled={Boolean(blocking)} onClick={() => create.mutate()}>
          <Sparkles className="size-4" aria-hidden />
          Criar automação
        </Button>
      </div>
    </div>
  )
}
