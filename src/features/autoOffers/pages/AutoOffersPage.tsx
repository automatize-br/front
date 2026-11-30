import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Save, Sparkles } from 'lucide-react'
import AlertDialog from '../../../components/ui/AlertDialog.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { planApi } from '../../../services/planApi.ts'
import { groupApi, whatsappApi } from '../../../services/whatsappApi.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import SendLimitBanner from '../../plans/components/SendLimitBanner.tsx'
import type { Marketplace } from '../../../types/marketplace.ts'
import { AUTO_OFFER_WEEKDAYS } from '../../../types/autoOffer.ts'
import type { AutoOfferWeekday, IAutoOffer, OfferCriterion, TemplateRotation } from '../../../types/autoOffer.ts'
import type { SendFormat } from '../../../types/message.ts'
import {
  applyCategoryChange,
  composeFormValidationError,
  mergeCategoryOptions,
  offersStepError,
  scheduleStepError,
  scheduleSummary,
  splitCategories,
  toDateInputValue,
  toggleInList,
} from '../helpers.ts'
import AutoOfferRow, { AutoOfferList } from '../components/AutoOfferRow.tsx'
import AutoOfferStepper from '../components/AutoOfferStepper.tsx'
import StepDestinations from '../components/StepDestinations.tsx'
import StepOffers from '../components/StepOffers.tsx'
import StepSchedule from '../components/StepSchedule.tsx'

// ============================================================================
// Ofertas Automáticas (Beta) — assistente em 3 etapas (ofertas, programação e
// destinos). Máx. 2 automações ativas. Presentational parts em ../components
// e lógica pura em ../helpers (testais).
// ============================================================================

const TZ = 'America/Sao_Paulo'
const RUN_NOW_UI_TIMEOUT_MS = 30 * 60 * 1000

export default function AutoOffersPage() {
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'new' | 'list'>('new')
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [stepError, setStepError] = useState<string | null>(null)
  const [name, setName] = useState('Ofertas automáticas')
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>([])
  const [offersPerCategory, setOffersPerCategory] = useState(3)
  const [oneCategoryPerCycle, setOneCategoryPerCycle] = useState(false)
  const [criterion, setCriterion] = useState<OfferCriterion>('discount')
  const [repeatDays, setRepeatDays] = useState(7)
  const [accountId, setAccountId] = useState('')
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [mentionAll, setMentionAll] = useState(false)
  const [postToGroupStatus, setPostToGroupStatus] = useState(false)
  const [templateIds, setTemplateIds] = useState<string[]>([])
  const [templateRotation, setTemplateRotation] = useState<TemplateRotation>('sequence')
  const [sendFormat, setSendFormat] = useState<SendFormat>('image')
  const [windowStart, setWindowStart] = useState('08:00')
  const [windowEnd, setWindowEnd] = useState('22:00')
  const [minInterval, setMinInterval] = useState(30)
  const [maxInterval, setMaxInterval] = useState(60)
  const [dailyPerGroup, setDailyPerGroup] = useState('')
  const [days, setDays] = useState<AutoOfferWeekday[]>([...AUTO_OFFER_WEEKDAYS])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [editing, setEditing] = useState<IAutoOffer | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<IAutoOffer | null>(null)
  const [confirmClear, setConfirmClear] = useState<IAutoOffer | null>(null)

  const { data: capabilities } = useQuery({ queryKey: ['auto-offers', 'capabilities'], queryFn: autoOfferApi.capabilities })
  const { data: list, isLoading, isError, refetch } = useQuery({
    queryKey: ['auto-offers'],
    queryFn: autoOfferApi.list,
    // Enquanto houver disparo manual em preparação, acompanha o resultado.
    // Cap de 30 min evita polling eterno se o backend/worker ficar indisponível.
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? []
      const pending = items.filter((item) => item.runNowRequestedAt)
      if (pending.length === 0) return false
      const oldest = Math.min(...pending.map((item) => new Date(item.runNowRequestedAt as string).getTime()))
      return Date.now() - oldest > RUN_NOW_UI_TIMEOUT_MS ? false : 5_000
    },
  })
  const { data: accounts } = useQuery({ queryKey: ['whatsapp-accounts'], queryFn: whatsappApi.listAccounts })
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })
  const { data: planLimits } = useQuery({ queryKey: ['plan-limits'], queryFn: planApi.getLimits })
  // Piso de frequência do PLANO (Plus 30 · Prime 15 · Ultra 10). O servidor é
  // a autoridade; aqui só ajustamos o formulário para o usuário não errar.
  const planMinGap = Math.max(10, Math.round(planLimits?.limits?.minSendGapMinutes ?? 10))
  // Teto diário por grupo do PLANO (Plus 15 · Prime 25 · Ultra 35). 0 = sem teto.
  const planDailyPerGroup = Math.max(0, Math.round(planLimits?.limits?.dailyPerGroup ?? 0))
  // Frequência EFETIVA = escolha do usuário, nunca abaixo do piso do plano.
  const effectiveMinInterval = Math.max(minInterval, planMinGap)
  const effectiveMaxInterval = Math.max(maxInterval, effectiveMinInterval)
  // Plataformas incluídas no PLANO (vazio/ausente = todas as ativas).
  const allowedMarketplaces = useMemo(() => {
    const all = capabilities?.marketplaces ?? []
    const list = planLimits?.marketplaces
    return Array.isArray(list) && list.length > 0 ? all.filter((marketplace) => list.includes(marketplace)) : all
  }, [capabilities, planLimits])

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''

  const { data: groups } = useQuery({
    queryKey: ['auto-offers', 'groups', effectiveAccount],
    queryFn: async () => {
      const first = await groupApi.list({
        whatsappAccountId: effectiveAccount,
        status: 'ACTIVE',
        sendOffers: true,
        limit: 100,
        page: 1,
      })
      const items = [...first.items]
      // Pagina até totalPages (nunca truncar grupos em silêncio).
      for (let page = 2; page <= first.totalPages; page++) {
        const next = await groupApi.list({
          whatsappAccountId: effectiveAccount,
          status: 'ACTIVE',
          sendOffers: true,
          limit: 100,
          page,
        })
        items.push(...next.items)
      }
      return { ...first, items }
    },
    enabled: Boolean(effectiveAccount),
  })
  const accountGroups = groups?.items ?? []
  const sendingLimit = planLimits?.limits.sendingGroups ?? null

  const tree = useMemo(() => capabilities?.categories.tree ?? [], [capabilities])
  const categoryOptions = useMemo(() => {
    const childIds = new Set(tree.filter((node) => node.parent !== null).map((node) => node.id))
    const base = mergeCategoryOptions(
      capabilities?.categories.canonical ?? [],
      capabilities?.categories.curated ?? [],
    ).filter((id) => !childIds.has(id))
    const topLevel = tree
      .filter((node) => node.parent === null)
      .map((node) => node.id)
      .filter((id) => !base.includes(id))
    return [...base, ...topLevel]
  }, [capabilities, tree])
  const categories = useMemo(
    () =>
      splitCategories(
        categoryIds,
        [...(capabilities?.categories.canonical ?? []), ...tree.map((node) => node.id)],
        capabilities?.categories.curated ?? [],
      ),
    [categoryIds, capabilities, tree],
  )
  const scheduleText = scheduleSummary({
    days,
    windowStart,
    windowEnd,
    minInterval: effectiveMinInterval,
    maxInterval: effectiveMaxInterval,
  })
  const activeCount = list?.activeCount ?? 0
  const maxActive = list?.maxActive ?? 2
  // Teto de CATEGORIAS por automação (vem de capabilities; fallback 30).
  const maxCategories = capabilities?.limits?.maxCategories ?? 30

  /**
   * Aplicar seleção de categorias respeitando o teto. Sem isso, selecionar
   * categorias + subcategorias passava de 30 e a API devolvia "Payload
   * inválido" (sem dizer o motivo).
   */
  function changeCategories(next: string[]) {
    const result = applyCategoryChange(categoryIds, next, maxCategories)
    if (result.blocked) {
      toast.warning(`Máximo de ${maxCategories} categorias por automação. Desmarque uma para escolher outra.`)
      return
    }
    setCategoryIds(result.ids)
  }

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['auto-offers'] })
  }

  function resetForm() {
    setName('Ofertas automáticas')
    setCategoryIds([])
    setDays([...AUTO_OFFER_WEEKDAYS])
    setMarketplaces([])
    setOffersPerCategory(3)
    setCriterion('discount')
    setRepeatDays(7)
    setAccountId('')
    setGroupIds([])
    setWindowStart('08:00')
    setWindowEnd('22:00')
    setMinInterval(30)
    setMaxInterval(60)
    setDailyPerGroup('')
    setOneCategoryPerCycle(false)
    setMentionAll(false)
    setPostToGroupStatus(false)
    setTemplateIds([])
    setTemplateRotation('sequence')
    setSendFormat('image')
    setStartDate('')
    setEndDate('')
    setStep(1)
    setStepError(null)
    setTab('list')
  }

  function startEdit(autoOffer: IAutoOffer) {
    const templateIds = autoOffer.templateIds ?? []
    const days = autoOffer.schedule?.daysOfWeek ?? []
    setEditing(autoOffer)
    setName(autoOffer.name)
    setCategoryIds([...(autoOffer.categories?.canonical ?? []), ...(autoOffer.categories?.curated ?? [])])
    setMarketplaces(autoOffer.marketplaces ?? [])
    setOffersPerCategory(autoOffer.offersPerCategory ?? 3)
    setOneCategoryPerCycle(autoOffer.oneCategoryPerCycle ?? false)
    setCriterion(autoOffer.criterion ?? 'discount')
    setRepeatDays(autoOffer.repeatDays ?? 7)
    setAccountId(autoOffer.whatsappAccountId)
    setGroupIds(autoOffer.groupIds)
    setMentionAll(autoOffer.mentionAll ?? false)
    setPostToGroupStatus(autoOffer.postToGroupStatus ?? false)
    setTemplateIds(templateIds.length > 0 ? templateIds : autoOffer.templateId ? [autoOffer.templateId] : [])
    setTemplateRotation(autoOffer.templateRotation ?? 'sequence')
    setSendFormat(autoOffer.sendFormat ?? 'image')
    setWindowStart(autoOffer.schedule?.windowStart ?? '08:00')
    setWindowEnd(autoOffer.schedule?.windowEnd ?? '22:00')
    setMinInterval(autoOffer.schedule?.minIntervalMinutes ?? 30)
    setMaxInterval(autoOffer.schedule?.maxIntervalMinutes ?? 60)
    setDailyPerGroup(autoOffer.schedule?.dailyPerGroup == null ? '' : String(autoOffer.schedule.dailyPerGroup))
    setDays(days.length > 0 ? (days as AutoOfferWeekday[]) : [...AUTO_OFFER_WEEKDAYS])
    setStartDate(toDateInputValue(autoOffer.schedule?.startDate ?? null, autoOffer.timezone || TZ))
    setEndDate(toDateInputValue(autoOffer.schedule?.endDate ?? null, autoOffer.timezone || TZ))
    setStep(1)
    setStepError(null)
    setTab('new')
  }

  function cancelEdit() {
    resetForm()
    setEditing(null)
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
        oneCategoryPerCycle,
        criterion,
        repeatDays,
        whatsappAccountId: effectiveAccount,
        groupIds,
        mentionAll,
        postToGroupStatus,
        sendFormat,
        ...(templateIds.length ? { templateIds, templateRotation } : {}),
        schedule: {
          // Data pura (YYYY-MM-DD): o servidor ancora na meia-noite do FUSO do
          // usuário. Mandar `toISOString()` de 00:00Z caía em 21h do dia
          // anterior em Brasília (bug 22/11 × 23/11).
          startDate: startDate || null,
          endDate: endDate || null,
          daysOfWeek: days,
          windowStart,
          windowEnd,
          minIntervalMinutes: effectiveMinInterval,
          maxIntervalMinutes: effectiveMaxInterval,
          dailyPerGroup: dailyPerGroup ? Number(dailyPerGroup) : null,
        },
      }),
    onSuccess: () => {
      invalidate()
      resetForm()
      toast.success('Oferta automática criada! Ela começa ativa.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const save = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('Nenhuma automação em edição.')
      return autoOfferApi.update(editing.autoOfferId, {
        name,
        timezone: TZ,
        categories,
        marketplaces,
        offersPerCategory,
        oneCategoryPerCycle,
        criterion,
        repeatDays,
        whatsappAccountId: effectiveAccount,
        groupIds,
        mentionAll,
        postToGroupStatus,
        templateIds,
        templateRotation,
        sendFormat,
        schedule: {
          startDate: startDate || null,
          endDate: endDate || null,
          daysOfWeek: days,
          windowStart,
          windowEnd,
          minIntervalMinutes: effectiveMinInterval,
          maxIntervalMinutes: effectiveMaxInterval,
          dailyPerGroup: dailyPerGroup ? Number(dailyPerGroup) : null,
        },
      })
    },
    onSuccess: () => {
      invalidate()
      resetForm()
      setEditing(null)
      toast.success('Automação atualizada.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const toggleEnabled = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => autoOfferApi.toggle(id, enabled),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  // "1 nicho por rodada" pode ser ligado/desligado em automação já criada.
  const toggleOneCategory = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      autoOfferApi.update(id, { oneCategoryPerCycle: enabled }),
    onSuccess: () => invalidate(),
    onError: (error) => toast.error(toApiError(error).message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => autoOfferApi.remove(id),
    onSuccess: (_result, id) => {
      invalidate()
      setConfirmDelete(null)
      if (editing?.autoOfferId === id) {
        resetForm()
        setEditing(null)
      }
      toast.success('Oferta automática excluída.')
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

  const validationError = composeFormValidationError({
    name,
    categoriesCount: categoryIds.length,
    windowStart,
    windowEnd,
    minInterval: effectiveMinInterval,
    maxInterval: effectiveMaxInterval,
    repeatDays,
    dailyPerGroup,
    startDate,
    endDate,
    selectedGroups: groupIds.length,
    sendingLimit,
    daysCount: days.length,
    minGapMinutes: planMinGap,
    planDailyPerGroup,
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

  function goToStep(next: 1 | 2 | 3) {
    setStepError(null)
    setStep(next)
  }

  function continueStep() {
    const error =
      step === 1
        ? offersStepError({ name, categoriesCount: categoryIds.length, maxCategories })
        : step === 2
          ? scheduleStepError({
              windowStart,
              windowEnd,
              minInterval: effectiveMinInterval,
              maxInterval: effectiveMaxInterval,
              repeatDays,
              dailyPerGroup,
              startDate,
              endDate,
              daysCount: days.length,
              minGapMinutes: planMinGap,
            })
          : null
    if (error) {
      setStepError(error)
      return
    }
    setStepError(null)
    setStep(step === 1 ? 2 : 3)
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            Ofertas automáticas
            <Badge variant="neutral" className="text-[10px] font-normal">Beta</Badge>
          </h1>
          <p className="mt-1 text-sm text-muted">Encontre ofertas e programe os envios para seus grupos.</p>
        </div>
        <Badge
          variant={activeCount >= maxActive ? 'warning' : 'info'}
          title={`Limite de automações ativas do plano (${maxActive}). Não é limite de envios por grupo.`}
        >
          {activeCount} de {maxActive} automações
        </Badge>
      </div>

      {/* Limite de disparos: aviso INFORMATIVO — nada aqui é bloqueado. */}
      <SendLimitBanner context="automation" />

      <Tabs
        tabs={[
          { id: 'new', label: editing ? 'Editar automação' : 'Nova automação' },
          { id: 'list', label: 'Minhas automações', count: list?.items.length ?? 0 },
        ]}
        active={tab}
        onChange={(id) => setTab(id === 'list' ? 'list' : 'new')}
      />

      {tab === 'new' ? (
        <Card className="overflow-hidden p-0">
          <div className="p-5 pb-4">
            <h2 className="text-lg font-semibold text-ink">{editing ? 'Editar automação' : 'Nova automação'}</h2>
            {editing ? <p className="text-sm text-muted">{editing.name}</p> : null}
            <div className="mt-4">
              <AutoOfferStepper step={step} onStepClick={goToStep} />
            </div>
          </div>

          <div className="space-y-5 px-5 pb-5">
            {step === 1 ? (
              <StepOffers
                name={name}
                onName={setName}
                marketplaces={allowedMarketplaces}
                selectedMarketplaces={marketplaces}
                onToggleMarketplace={(value) => {
                  setMarketplaces(toggleInList(marketplaces, value))
                }}
                categoryOptions={categoryOptions}
                selectedCategories={categoryIds}
                onCategoriesChange={changeCategories}
                maxCategories={maxCategories}
                tree={tree}
                offersPerCategory={offersPerCategory}
                onOffersPerCategory={(value) => {
                  setOffersPerCategory(value)
                }}
                oneCategoryPerCycle={oneCategoryPerCycle}
                onOneCategoryPerCycle={setOneCategoryPerCycle}
                criterion={criterion}
                onCriterion={(value) => {
                  setCriterion(value)
                }}
              />
            ) : step === 2 ? (
              <StepSchedule
                windowStart={windowStart}
                onWindowStart={setWindowStart}
                windowEnd={windowEnd}
                onWindowEnd={setWindowEnd}
                minInterval={effectiveMinInterval}
                onMinInterval={setMinInterval}
                maxInterval={effectiveMaxInterval}
                onMaxInterval={setMaxInterval}
                repeatDays={repeatDays}
                onRepeatDays={setRepeatDays}
                dailyPerGroup={dailyPerGroup}
                onDailyPerGroup={setDailyPerGroup}
                startDate={startDate}
                onStartDate={setStartDate}
                endDate={endDate}
                onEndDate={setEndDate}
                days={days}
                onDaysChange={setDays}
                minGapMinutes={planMinGap}
                planDailyPerGroup={planDailyPerGroup}
              />
            ) : (
              <StepDestinations
                accounts={connected}
                accountId={effectiveAccount}
                onAccountId={(value) => {
                  setAccountId(value)
                  setGroupIds([])
                }}
                templates={templates ?? []}
                templateIds={templateIds}
                onTemplateIds={setTemplateIds}
                templateRotation={templateRotation}
                onTemplateRotation={setTemplateRotation}
                sendFormat={sendFormat}
                onSendFormat={setSendFormat}
                groups={accountGroups}
                groupIds={groupIds}
                onGroupIds={setGroupIds}
                mentionAll={mentionAll}
                onMentionAll={setMentionAll}
                postToGroupStatus={postToGroupStatus}
                onPostToGroupStatus={setPostToGroupStatus}
                sendingLimit={sendingLimit}
                name={name}
                marketplaces={marketplaces}
                categoriesCount={categoryIds.length}
                scheduleText={scheduleText}
                dailyPerGroup={dailyPerGroup ? Number(dailyPerGroup) : null}
              />
            )}

            {step === 3 ? (
              blocking ? (
                <p className="text-sm text-warning">{blocking}</p>
              ) : editing ? (
                <span className="text-sm text-muted">As mudanças valem a partir da próxima busca.</span>
              ) : activeCount >= maxActive ? (
                <p className="text-sm text-warning">
                  Seu plano permite {maxActive} automações ativas. Desative uma para criar outra.{' '}
                  <strong>Isso não muda o limite de envios por grupo.</strong>
                </p>
              ) : (
                <span className="text-sm text-muted">A automação começa ativa dentro da janela configurada.</span>
              )
            ) : null}

            {stepError ? (
              <p role="alert" className="text-sm text-warning">
                {stepError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            {step === 1 ? (
              <>
                {editing ? (
                  <Button variant="ghost" className="w-full sm:w-auto" onClick={cancelEdit}>
                    Cancelar edição
                  </Button>
                ) : (
                  <span className="hidden sm:block" aria-hidden />
                )}
                <Button className="w-full sm:w-auto" onClick={continueStep}>
                  Continuar
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </>
            ) : step === 2 ? (
              <>
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => goToStep(1)}>
                  <ArrowLeft className="size-4" aria-hidden />
                  Voltar
                </Button>
                <Button className="w-full sm:w-auto" onClick={continueStep}>
                  Continuar
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => goToStep(2)}>
                  <ArrowLeft className="size-4" aria-hidden />
                  Voltar
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  loading={editing ? save.isPending : create.isPending}
                  disabled={Boolean(blocking) || (!editing && activeCount >= maxActive)}
                  onClick={() => (editing ? save.mutate() : create.mutate())}
                >
                  {editing ? <Save className="size-4" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  {editing ? 'Salvar alterações' : 'Criar automação'}
                </Button>
              </>
            )}
          </div>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-16" />
      ) : isError ? (
        <EmptyState
          icon={Sparkles}
          title="Não foi possível carregar"
          description="Erro ao buscar as automações."
          action={<Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button>}
        />
      ) : (list?.items ?? []).length === 0 ? (
        <EmptyState icon={Sparkles} title="Nenhuma automação" description="Crie a primeira na aba Nova automação." />
      ) : (
        <AutoOfferList>
          {(list?.items ?? []).map((autoOffer) => (
            <AutoOfferRow
              key={autoOffer.autoOfferId}
              autoOffer={autoOffer}
              activeCount={activeCount}
              maxActive={maxActive}
              togglePending={toggleEnabled.isPending}
              clearPending={clearOffers.isPending}
              removePending={remove.isPending}
              oneCategoryPending={toggleOneCategory.isPending}
              onToggle={(checked) => toggleEnabled.mutate({ id: autoOffer.autoOfferId, enabled: checked })}
              onToggleOneCategory={(checked) =>
                toggleOneCategory.mutate({ id: autoOffer.autoOfferId, enabled: checked })
              }
              onEdit={() => startEdit(autoOffer)}
              onClear={() => setConfirmClear(autoOffer)}
              onDelete={() => setConfirmDelete(autoOffer)}
            />
          ))}
        </AutoOfferList>
      )}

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
