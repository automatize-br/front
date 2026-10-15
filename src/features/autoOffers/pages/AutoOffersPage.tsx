import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, Loader2, Sparkles, Wand2 } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import {
  AUTO_OFFER_WEEKDAYS,
  OFFER_CRITERIA,
  OFFER_CRITERIA_LABELS,
} from '../../../types/autoOffer.ts'
import type { AutoOfferWeekday, IAutoOffer, OfferCriterion } from '../../../types/autoOffer.ts'
import { categoryLabel, composeFormValidationError, labelForMarketplace, labelForWeekday, toggleInList } from '../helpers.ts'
import ChipGroup from '../components/ChipGroup.tsx'
import MultiSelect from '../../../components/ui/MultiSelect.tsx'
import OfferPreview from '../components/OfferPreview.tsx'
import AutoOfferRow, { AutoOfferList } from '../components/AutoOfferRow.tsx'

// ============================================================================
// Ofertas Automáticas (Beta) — busca ao vivo nas plataformas afiliadas, salva
// as 2–3 melhores por categoria (em "Minhas ofertas") e dispara nos grupos
// escolhidos. Máx. 2 automações ativas. Presentational parts em ../components
// e lógica pura em ../helpers (testais).
// ============================================================================

const TZ = 'America/Sao_Paulo'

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
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [previewElapsed, setPreviewElapsed] = useState(0)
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

  // Limpa a prévia quando qualquer filtro de busca muda
  const resetPreview = () => setPreviewId(null)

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
      setPreviewId(null)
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

  // Preview ASSÍNCRONO: dispara o job e faz polling até DONE/FAILED (a busca pode
  // levar minutos — o usuário vê claramente que a plataforma está trabalhando).
  const startPreview = useMutation({
    mutationFn: () =>
      autoOfferApi.startPreview({ categories, ...(marketplaces.length ? { marketplaces } : {}), offersPerCategory, criterion }),
    onMutate: () => setPreviewId(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['auto-offers', 'capabilities'] })
      setPreviewElapsed(0)
      setPreviewId(result.previewId)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const {
    data: previewStatus,
    isError: previewPollFailed,
    error: previewPollError,
  } = useQuery({
    queryKey: ['auto-offers', 'preview', previewId],
    queryFn: () => autoOfferApi.getPreview(previewId as string),
    enabled: Boolean(previewId),
    // Para o polling em erro (nunca fica em loop infinito) ou quando concluir.
    refetchInterval: (query) =>
      query.state.status === 'error' ? false : (query.state.data?.status ?? 'PENDING') === 'PENDING' ? 2500 : false,
  })

  // Derivado da query (sem setState síncrono em effect).
  const previewing = Boolean(previewId) && !previewPollFailed && (previewStatus?.status ?? 'PENDING') === 'PENDING'
  const previewOffers = previewStatus?.status === 'DONE' ? (previewStatus.offers ?? []) : null
  const previewError = previewId
    ? previewStatus?.status === 'FAILED'
      ? previewStatus.error || 'Não foi possível buscar as ofertas.'
      : previewPollFailed
        ? toApiError(previewPollError).message
        : null
    : null

  // Cronômetro enquanto a plataforma trabalha (setState só dentro do interval).
  useEffect(() => {
    if (!previewId) return
    const startedAt = Date.now()
    const timer = setInterval(() => setPreviewElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [previewId])

  const validationError = composeFormValidationError({
    name,
    categoriesCount: canonical.length + curated.length,
    windowStart,
    windowEnd,
    minInterval,
    maxInterval,
    repeatDays,
    dailyPerGroup,
    startDate,
    endDate,
    selectedGroups: groupIds.length,
    sendingLimit,
  })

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
                resetPreview()
                setOffersPerCategory(Number(event.target.value))
              }}
              options={[{ value: '2', label: '2' }, { value: '3', label: '3' }]}
            />
            <Select
              label="Priorizar"
              value={criterion}
              onChange={(event) => {
                resetPreview()
                setCriterion(event.target.value as OfferCriterion)
              }}
              options={OFFER_CRITERIA.map((value) => ({ value, label: OFFER_CRITERIA_LABELS[value] }))}
            />
          </div>
        </div>

        {/* Categorias canônicas */}
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Categorias (catálogo)</p>
          <ChipGroup
            options={capabilities?.categories.canonical ?? []}
            selected={canonical}
            onToggle={(id) => {
              resetPreview()
              setCanonical(toggleInList(canonical, id))
            }}
            getLabel={categoryLabel}
            testId="chips-canonical"
          />
        </div>

        {/* Categorias curadas */}
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-medium text-ink">Categorias (busca na web)</p>
          <ChipGroup
            options={capabilities?.categories.curated ?? []}
            selected={curated}
            onToggle={(id) => {
              resetPreview()
              setCurated(toggleInList(curated, id))
            }}
            getLabel={categoryLabel}
            testId="chips-curated"
          />
        </div>

        {/* Plataformas afiliadas */}
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-ink">Plataformas (vazio = todas as afiliadas)</p>
          <ChipGroup
            options={capabilities?.marketplaces ?? []}
            selected={marketplaces}
            onToggle={(value) => {
              resetPreview()
              setMarketplaces(toggleInList(marketplaces, value))
            }}
            getLabel={labelForMarketplace}
            emptyMessage="Nenhuma plataforma afiliada — conecte em Configurações → Plataformas."
            testId="chips-marketplaces"
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Button
            variant="outline"
            loading={startPreview.isPending || previewing}
            disabled={
              (canonical.length + curated.length) === 0 ||
              (capabilities?.searchBudget.remaining ?? 1) <= 0 ||
              previewing
            }
            onClick={() => startPreview.mutate()}
          >
            <Eye className="size-4" aria-hidden />
            {previewing ? 'Buscando…' : 'Pré-visualizar ofertas'}
          </Button>
          {capabilities && (
            <span className="text-xs text-muted">
              {capabilities.searchBudget.remaining <= 0
                ? 'Orçamento de buscas do dia esgotado.'
                : `Buscas hoje: ${capabilities.searchBudget.remaining}/${capabilities.searchBudget.limit}`}
            </span>
          )}
        </div>

        {previewing && (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl border-2 border-primary/50 bg-primary/5 p-4 shadow-sm"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="mt-0.5 size-6 shrink-0 animate-spin text-primary" aria-hidden />
            <div>
              <p className="text-sm font-bold text-primary">⏳ Estamos trabalhando na sua solicitação…</p>
              <p className="mt-0.5 text-xs text-muted">
                A plataforma está buscando as melhores ofertas para você. <strong className="text-ink">Isso pode levar
                alguns minutos — não feche esta página.</strong> Tempo decorrido:{' '}
                <span className="font-semibold text-ink">{previewElapsed}s</span>
              </p>
            </div>
          </div>
        )}

        {previewError && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/5 p-4 text-sm text-danger" role="alert">
            {previewError}
          </div>
        )}

        {previewOffers && <OfferPreview offers={previewOffers} />}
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
          <ChipGroup options={AUTO_OFFER_WEEKDAYS} selected={days} onToggle={(value) => setDays(toggleInList(days, value))} getLabel={labelForWeekday} testId="chips-days" />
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
            <MultiSelect
              label="Grupos de destino"
              options={accountGroups.map((group) => ({ value: group.groupId, label: group.name }))}
              selected={groupIds}
              onChange={setGroupIds}
              placeholder="Selecione os grupos…"
              searchPlaceholder="Buscar grupo…"
              testId="multiselect-groups"
            />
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
          <AutoOfferList>
            {(list?.items ?? []).map((autoOffer) => (
              <AutoOfferRow
                key={autoOffer.autoOfferId}
                autoOffer={autoOffer}
                activeCount={activeCount}
                maxActive={maxActive}
                togglePending={toggleEnabled.isPending}
                runPending={runNow.isPending}
                clearPending={clearOffers.isPending}
                removePending={remove.isPending}
                onToggle={(checked) => toggleEnabled.mutate({ id: autoOffer.autoOfferId, enabled: checked })}
                onRun={() => setConfirmRun(autoOffer)}
                onClear={() => setConfirmClear(autoOffer)}
                onDelete={() => setConfirmDelete(autoOffer)}
              />
            ))}
          </AutoOfferList>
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
