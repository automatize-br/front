import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eraser, Eye, Play, Sparkles, Trash2, Wand2 } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS, PRODUCT_CATEGORY_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import { formatBRL } from '../../../utils/format.ts'
import {
  AUTO_OFFER_WEEKDAYS,
  AUTO_OFFER_WEEKDAY_LABELS,
  OFFER_CRITERIA,
  OFFER_CRITERIA_LABELS,
} from '../../../types/autoOffer.ts'
import type { AutoOfferWeekday, IAutoOffer, IAutoOfferFound, OfferCriterion } from '../../../types/autoOffer.ts'

// ============================================================================
// Ofertas Automáticas (Beta) — busca ao vivo nas plataformas afiliadas, salva
// as 2–3 melhores por categoria (em "Minhas ofertas") e dispara nos grupos
// escolhidos. Máx. 2 automações ativas.
// ============================================================================

const TZ = 'America/Sao_Paulo'

function categoryLabel(id: string): string {
  return PRODUCT_CATEGORY_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1)
}

function shortDateTime(iso: string | null): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export default function AutoOffersPage() {
  const queryClient = useQueryClient()

  const [name, setName] = useState('Ofertas automáticas')
  const [canonical, setCanonical] = useState<string[]>([])
  const [curated, setCurated] = useState<string[]>([])
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>([])
  const [offersPerCategory, setOffersPerCategory] = useState(3)
  const [criterion, setCriterion] = useState<OfferCriterion>('discount')
  const [repeatDays, setRepeatDays] = useState(7)
  const [accountId, setAccountId] = useState('')
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [templateId, setTemplateId] = useState('')
  const [windowStart, setWindowStart] = useState('08:00')
  const [windowEnd, setWindowEnd] = useState('22:00')
  const [minInterval, setMinInterval] = useState(40)
  const [maxInterval, setMaxInterval] = useState(70)
  const [dailyPerGroup, setDailyPerGroup] = useState('')
  const [days, setDays] = useState<AutoOfferWeekday[]>([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [preview, setPreview] = useState<IAutoOfferFound[] | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<IAutoOffer | null>(null)
  const [confirmRun, setConfirmRun] = useState<IAutoOffer | null>(null)
  const [confirmClear, setConfirmClear] = useState<IAutoOffer | null>(null)

  const { data: capabilities } = useQuery({ queryKey: ['auto-offers', 'capabilities'], queryFn: autoOfferApi.capabilities })
  const { data: list, isLoading, isError, refetch } = useQuery({ queryKey: ['auto-offers'], queryFn: autoOfferApi.list })
  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''

  const { data: groups } = useQuery({
    queryKey: ['auto-offers', 'groups', effectiveAccount],
    queryFn: () => groupApi.list({ whatsappAccountId: effectiveAccount, status: 'ACTIVE', limit: 100 }),
    enabled: Boolean(effectiveAccount),
  })
  const accountGroups = groups?.items ?? []
  const sendingLimit = planLimits?.limits.sendingGroups ?? null

  const categories = useMemo(() => ({ canonical, curated }), [canonical, curated])
  const activeCount = list?.activeCount ?? 0
  const maxActive = list?.maxActive ?? 2

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['auto-offers'] })
  }

  const create = useMutation({
    mutationFn: () =>
      autoOfferApi.create({
        name,
        enabled: true,
        timezone: TZ,
        categories,
        ...(marketplaces.length ? { marketplaces } : {}),
        offersPerCategory,
        criterion,
        repeatDays,
        whatsappAccountId: effectiveAccount,
        groupIds,
        ...(templateId ? { templateId } : {}),
        schedule: {
          startDate: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : null,
          endDate: endDate ? new Date(`${endDate}T00:00:00Z`).toISOString() : null,
          daysOfWeek: days,
          windowStart,
          windowEnd,
          minIntervalMinutes: minInterval,
          maxIntervalMinutes: maxInterval,
          dailyPerGroup: dailyPerGroup ? Number(dailyPerGroup) : null,
        },
      }),
    onSuccess: () => {
      invalidate()
      setName('Ofertas automáticas')
      setCanonical([])
      setCurated([])
      setMarketplaces([])
      setGroupIds([])
      setPreview(null)
      setStartDate('')
      setEndDate('')
      toast.success('Oferta automática criada! Ela começa ativa.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggleEnabled = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => autoOfferApi.toggle(id, enabled),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => autoOfferApi.remove(id),
    onSuccess: () => {
      invalidate()
      setConfirmDelete(null)
      toast.success('Oferta automática excluída.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const runNow = useMutation({
    mutationFn: (id: string) => autoOfferApi.runNow(id),
    onSuccess: () => {
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success('Ciclo executado — as ofertas foram salvas em "Minhas ofertas".')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const clearOffers = useMutation({
    mutationFn: (id: string) => autoOfferApi.clearOffers(id),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      toast.success(`${result.removed} oferta(s) removida(s) das salvas.`)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const previewMutation = useMutation({
    mutationFn: () => autoOfferApi.preview({ categories, ...(marketplaces.length ? { marketplaces } : {}), offersPerCategory, criterion }),
    onMutate: () => setPreview(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['auto-offers', 'capabilities'] })
      setPreview(result.offers)
      if (result.offers.length === 0) toast.warning('Nenhuma oferta encontrada (filtros ou orçamento de busca esgotado).')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const validationError =
    name.trim().length < 1
      ? 'Informe um nome.'
      : name.trim().length > 80
        ? 'O nome deve ter até 80 caracteres.'
        : (canonical.length + curated.length) === 0
          ? 'Escolha ao menos uma categoria.'
          : windowStart.length < 4 || windowEnd.length < 4
            ? 'Informe os horários da janela (HH:MM).'
            : windowStart >= windowEnd
              ? 'O horário de início deve ser antes do fim.'
              : minInterval < 1 || maxInterval < 1 || minInterval > 1440 || maxInterval > 1440
                ? 'Intervalo entre 1 e 1440 minutos.'
                : minInterval > maxInterval
                  ? 'O intervalo mínimo não pode ser maior que o máximo.'
                  : repeatDays < 0 || repeatDays > 30
                    ? 'Evitar repetidos: entre 0 e 30 dias.'
                    : dailyPerGroup && (Number(dailyPerGroup) < 1 || Number(dailyPerGroup) > 1000)
                      ? 'Ofertas/dia por grupo: entre 1 e 1000.'
                      : startDate && endDate && startDate > endDate
                        ? 'A data de término deve ser depois do início.'
                        : sendingLimit !== null && groupIds.length > sendingLimit
                          ? `Selecione no máximo ${sendingLimit} grupo(s) — limite do seu plano.`
                          : null

  const missing =
    connected.length === 0
      ? 'Conecte uma instância WhatsApp primeiro.'
      : capabilities !== undefined && capabilities.marketplaces.length === 0
        ? 'Nenhuma plataforma afiliada — conecte uma em Plataformas.'
        : groupIds.length === 0
          ? 'Selecione ao menos um grupo de destino.'
          : null

  const blocking = validationError ?? missing

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            Ofertas automáticas
            <Badge variant="neutral" className="text-[10px] font-normal">Beta</Badge>
          </h1>
          <p className="mt-1 text-sm text-muted">
            A Vupia busca ofertas nas suas plataformas, salva as melhores e dispara nos grupos escolhidos.
          </p>
        </div>
        <Badge variant={activeCount >= maxActive ? 'warning' : 'info'}>
          {activeCount}/{maxActive} ativas
        </Badge>
      </div>

      {/* Card — configuração */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Sparkles className="size-4 text-primary" aria-hidden />
          Escolha as ofertas
        </h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <InputField label="Nome da automação" value={name} onChange={(event) => setName(event.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Ofertas por categoria"
              value={String(offersPerCategory)}
              onChange={(event) => {
                setPreview(null)
                setOffersPerCategory(Number(event.target.value))
              }}
              options={[{ value: '2', label: '2' }, { value: '3', label: '3' }]}
            />
            <Select
              label="Priorizar"
              value={criterion}
              onChange={(event) => {
                setPreview(null)
                setCriterion(event.target.value as OfferCriterion)
              }}
              options={OFFER_CRITERIA.map((value) => ({ value, label: OFFER_CRITERIA_LABELS[value] }))}
            />
          </div>
        </div>

        {/* Categorias canônicas */}
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Categorias (catálogo)</p>
          <div className="flex flex-wrap gap-1.5">
            {(capabilities?.categories.canonical ?? []).map((id) => (
              <button
                key={`c-${id}`}
                type="button"
                onClick={() => {
                  setPreview(null)
                  setCanonical((current) => toggle(current, id))
                }}
                aria-pressed={canonical.includes(id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  canonical.includes(id) ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
                }`}
              >
                {categoryLabel(id)}
              </button>
            ))}
          </div>
        </div>

        {/* Categorias curadas */}
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-medium text-ink">Categorias (busca na web)</p>
          <div className="flex flex-wrap gap-1.5">
            {(capabilities?.categories.curated ?? []).map((id) => (
              <button
                key={`k-${id}`}
                type="button"
                onClick={() => {
                  setPreview(null)
                  setCurated((current) => toggle(current, id))
                }}
                aria-pressed={curated.includes(id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  curated.includes(id) ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
                }`}
              >
                {categoryLabel(id)}
              </button>
            ))}
          </div>
        </div>

        {/* Plataformas afiliadas */}
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Plataformas (vazio = todas as afiliadas)</p>
          {(capabilities?.marketplaces ?? []).length === 0 ? (
            <p className="text-sm text-muted">Nenhuma plataforma afiliada — conecte em Configurações → Plataformas.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(capabilities?.marketplaces ?? []).map((marketplace) => (
                <button
                  key={marketplace}
                  type="button"
                  onClick={() => {
                    setPreview(null)
                    setMarketplaces((current) => toggle(current, marketplace))
                  }}
                  aria-pressed={marketplaces.includes(marketplace)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    marketplaces.includes(marketplace) ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
                  }`}
                >
                  {MARKETPLACE_LABELS[marketplace]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Button
            variant="outline"
            loading={previewMutation.isPending}
            disabled={(canonical.length + curated.length) === 0 || (capabilities?.searchBudget.remaining ?? 1) <= 0}
            onClick={() => previewMutation.mutate()}
          >
            <Eye className="size-4" aria-hidden />
            Pré-visualizar ofertas
          </Button>
          {capabilities && (
            <span className="text-xs text-muted">
              {capabilities.searchBudget.remaining <= 0
                ? 'Orçamento de buscas do dia esgotado.'
                : `Buscas hoje: ${capabilities.searchBudget.remaining}/${capabilities.searchBudget.limit}`}
            </span>
          )}
        </div>

        {preview && (
          <div className="mt-3 rounded-xl bg-canvas p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Ofertas que seriam usadas ({preview.length})
            </p>
            {preview.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma oferta corresponde.</p>
            ) : (
              <ul className="space-y-1.5">
                {preview.map((offer) => (
                  <li key={offer.key} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate text-ink">{offer.title}</span>
                    <Badge variant="neutral">{MARKETPLACE_LABELS[offer.marketplace]}</Badge>
                    {offer.currentPrice !== null && <b className="text-ink">{formatBRL(offer.currentPrice)}</b>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* Card — agenda */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
          <Wand2 className="size-4 text-primary" aria-hidden />
          Programe os envios
        </h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InputField label="Início (HH:MM)" type="time" value={windowStart} onChange={(event) => setWindowStart(event.target.value)} />
          <InputField label="Fim (HH:MM)" type="time" value={windowEnd} onChange={(event) => setWindowEnd(event.target.value)} />
          <InputField label="Evitar repetidos (0–30 dias)" type="number" value={String(repeatDays)} onChange={(event) => setRepeatDays(Number(event.target.value))} />
          <InputField label="Intervalo mínimo (min)" type="number" value={String(minInterval)} onChange={(event) => setMinInterval(Number(event.target.value) || 1)} />
          <InputField label="Intervalo máximo (min)" type="number" value={String(maxInterval)} onChange={(event) => setMaxInterval(Number(event.target.value) || 1)} />
          <InputField label="Ofertas/dia por grupo (opcional)" type="number" value={dailyPerGroup} onChange={(event) => setDailyPerGroup(event.target.value)} />
          <InputField label="Começar em" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          <InputField label="Término" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>

        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Dias da semana (vazio = todos)</p>
          <div className="flex flex-wrap gap-1.5">
            {AUTO_OFFER_WEEKDAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setDays((current) => toggle(current, day))}
                aria-pressed={days.includes(day)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  days.includes(day) ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
                }`}
              >
                {AUTO_OFFER_WEEKDAY_LABELS[day]}
              </button>
            ))}
          </div>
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
              ...(connected.length === 0 ? [{ value: '', label: 'Nenhuma conta conectada' }] : []),
              ...connected.map((account) => ({ value: account.whatsappAccountId, label: account.displayName || account.instanceName })),
            ]}
          />
          <Select
            label="Template da mensagem (opcional)"
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
            options={[
              { value: '', label: 'Padrão da Vupia' },
              ...(templates ?? []).filter((template) => template.active).map((template) => ({ value: template.templateId, label: template.name })),
            ]}
          />
        </div>

        <div className="mt-4">
          <p className="mb-1.5 flex items-center gap-2 text-sm font-medium text-ink">
            Grupos de destino
            {sendingLimit !== null && <Badge variant={groupIds.length > sendingLimit ? 'warning' : 'neutral'}>{groupIds.length}/{sendingLimit}</Badge>}
          </p>
          {accountGroups.length === 0 ? (
            <p className="text-sm text-muted">Nenhum grupo nesta conta. Sincronize em "Meus grupos".</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {accountGroups.map((group) => (
                <button
                  key={group.groupId}
                  type="button"
                  onClick={() => setGroupIds((current) => toggle(current, group.groupId))}
                  aria-pressed={groupIds.includes(group.groupId)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    groupIds.includes(group.groupId) ? 'border-primary bg-primary text-white' : 'border-line-strong text-muted hover:border-primary/50'
                  }`}
                >
                  {group.name}
                </button>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-muted">Os grupos escolhidos aqui recebem as ofertas mesmo sem "Enviar Ofertas" ativo.</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {blocking ? (
            <p className="text-sm text-warning">{blocking}</p>
          ) : activeCount >= maxActive ? (
            <p className="text-sm text-warning">Você já tem {maxActive} automações ativas. Desative uma para criar outra.</p>
          ) : (
            <span className="text-sm text-muted">A automação começa ativa dentro da janela configurada.</span>
          )}
          <Button loading={create.isPending} disabled={Boolean(blocking) || activeCount >= maxActive} onClick={() => create.mutate()}>
            <Sparkles className="size-4" aria-hidden />
            Criar automação
          </Button>
        </div>
      </Card>

      {/* Lista */}
      <div>
        <h2 className="mb-2 text-sm font-bold text-ink">Minhas automações</h2>
        {isLoading ? (
          <Skeleton className="h-16" />
        ) : isError ? (
          <EmptyState
            icon={Sparkles}
            title="Não foi possível carregar"
            description="Erro ao buscar as automações."
            action={<Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button>}
          />
        ) : (list?.items ?? []).length === 0 ? (
          <EmptyState icon={Sparkles} title="Nenhuma automação" description="Crie a primeira automação acima." />
        ) : (
          <Card className="divide-y divide-line">
            {(list?.items ?? []).map((autoOffer) => {
              const last = autoOffer.lastExecution
              const statusBadge = last
                ? last.status === 'COMPLETED'
                  ? { variant: 'success' as const, label: `Última: concluída (${last.scheduledCount} agendada${last.scheduledCount === 1 ? '' : 's'})` }
                  : last.status === 'PARTIAL'
                    ? { variant: 'warning' as const, label: 'Última: parcial' }
                    : last.status === 'FAILED'
                      ? { variant: 'danger' as const, label: 'Última: falhou' }
                      : last.status === 'RUNNING'
                        ? { variant: 'info' as const, label: 'Última: executando' }
                        : { variant: 'neutral' as const, label: 'Última: pulada' }
                : null
              return (
              <div key={autoOffer.autoOfferId} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <Toggle
                    checked={autoOffer.enabled}
                    disabled={toggleEnabled.isPending || (!autoOffer.enabled && activeCount >= maxActive)}
                    onChange={(checked) => toggleEnabled.mutate({ id: autoOffer.autoOfferId, enabled: checked })}
                    label={`Ativar ${autoOffer.name}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{autoOffer.name}</p>
                    <p className="text-xs text-muted">
                      {[...(autoOffer.categories.canonical ?? []), ...(autoOffer.categories.curated ?? [])].map(categoryLabel).join(', ') || '—'}
                      {' · '}
                      {autoOffer.offersPerCategory} por categoria · {autoOffer.groupIds.length} grupo(s)
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Próxima: {shortDateTime(autoOffer.nextRunAt)}
                      {autoOffer.enabled && activeCount >= maxActive ? ' · teto de ativas atingido' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {statusBadge && <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>}
                  <Badge variant={autoOffer.enabled ? 'success' : 'neutral'}>{autoOffer.enabled ? 'Ativa' : 'Inativa'}</Badge>
                  <button
                    type="button"
                    title="Executar agora"
                    aria-label={`Executar agora ${autoOffer.name}`}
                    disabled={!autoOffer.enabled || runNow.isPending}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => setConfirmRun(autoOffer)}
                  >
                    <Play className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    title="Limpar ofertas salvas"
                    aria-label={`Limpar ofertas salvas de ${autoOffer.name}`}
                    disabled={clearOffers.isPending}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => setConfirmClear(autoOffer)}
                  >
                    <Eraser className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    title="Excluir"
                    aria-label={`Excluir ${autoOffer.name}`}
                    disabled={remove.isPending}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => setConfirmDelete(autoOffer)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
              )
            })}
          </Card>
        )}
      </div>

      <AlertDialog
        open={confirmDelete !== null}
        title="Excluir automação?"
        description={confirmDelete ? `"${confirmDelete.name}" será removida e os envios pendentes cancelados.` : undefined}
        confirmLabel="Excluir"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => confirmDelete && remove.mutate(confirmDelete.autoOfferId)}
        onClose={() => setConfirmDelete(null)}
      />

      <AlertDialog
        open={confirmRun !== null}
        title="Executar agora?"
        description={
          confirmRun
            ? `"${confirmRun.name}" buscará ofertas AGORA e enviará nos grupos escolhidos, fora da janela e sem os limites do plano. É um teste real — as ofertas vão para o WhatsApp.`
            : undefined
        }
        confirmLabel="Enviar agora"
        loading={runNow.isPending}
        onConfirm={() => confirmRun && runNow.mutate(confirmRun.autoOfferId)}
        onClose={() => setConfirmRun(null)}
      />

      <AlertDialog
        open={confirmClear !== null}
        title="Limpar ofertas salvas?"
        description={
          confirmClear
            ? `Remove das salvas as ofertas criadas por "${confirmClear.name}". Você pode recriá-las no próximo ciclo.`
            : undefined
        }
        confirmLabel="Limpar"
        variant="danger"
        loading={clearOffers.isPending}
        onConfirm={() => confirmClear && clearOffers.mutate(confirmClear.autoOfferId)}
        onClose={() => setConfirmClear(null)}
      />
    </div>
  )
}
