import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, BarChart3, Eye, Loader2, Sparkles } from 'lucide-react'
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
import type { Marketplace } from '../../../types/marketplace.ts'
import { AUTO_OFFER_WEEKDAYS } from '../../../types/autoOffer.ts'
import type { AutoOfferWeekday, IAutoOffer, OfferCriterion } from '../../../types/autoOffer.ts'
import {
  composeFormValidationError,
  mergeCategoryOptions,
  offersStepError,
  scheduleStepError,
  scheduleSummary,
  splitCategories,
  toggleInList,
} from '../helpers.ts'
import AutoOfferRow, { AutoOfferList } from '../components/AutoOfferRow.tsx'
import AutoOfferStepper from '../components/AutoOfferStepper.tsx'
import OfferPreview from '../components/OfferPreview.tsx'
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
  const [days, setDays] = useState<AutoOfferWeekday[]>([...AUTO_OFFER_WEEKDAYS])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [previewElapsed, setPreviewElapsed] = useState(0)
  const [confirmDelete, setConfirmDelete] = useState<IAutoOffer | null>(null)
  const [confirmRun, setConfirmRun] = useState<IAutoOffer | null>(null)
  const [confirmClear, setConfirmClear] = useState<IAutoOffer | null>(null)
  // Pedidos manuais aceitos (202) aguardando o worker terminar — para o toast final.
  // Ref: só alimenta toasts, não precisa re-renderizar a lista.
  const pendingRunsRef = useRef<Record<string, string>>({})
  const [expiredRuns, setExpiredRuns] = useState<Set<string>>(new Set())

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

  const connected = (accounts ?? []).filter((account) => account.status === 'CONNECTED')
  const effectiveAccount = accountId || connected[0]?.whatsappAccountId || ''

  const { data: groups } = useQuery({
    queryKey: ['auto-offers', 'groups', effectiveAccount],
    queryFn: () => groupApi.list({ whatsappAccountId: effectiveAccount, status: 'ACTIVE', limit: 100 }),
    enabled: Boolean(effectiveAccount),
  })
  const accountGroups = groups?.items ?? []
  const sendingLimit = planLimits?.limits.sendingGroups ?? null

  const categoryOptions = useMemo(
    () => mergeCategoryOptions(capabilities?.categories.canonical ?? [], capabilities?.categories.curated ?? []),
    [capabilities],
  )
  const categories = useMemo(
    () => splitCategories(categoryIds, capabilities?.categories.canonical ?? [], capabilities?.categories.curated ?? []),
    [categoryIds, capabilities],
  )
  const scheduleText = scheduleSummary({ days, windowStart, windowEnd, minInterval, maxInterval })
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
      setCategoryIds([])
      setDays([...AUTO_OFFER_WEEKDAYS])
      setMarketplaces([])
      setGroupIds([])
      setPreviewId(null)
      setStartDate('')
      setEndDate('')
      setStep(1)
      setStepError(null)
      setTab('list')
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
    onSuccess: (result, id) => {
      // Libera o diálogo imediatamente; o backend segue em segundo plano.
      setConfirmRun(null)
      pendingRunsRef.current = { ...pendingRunsRef.current, [id]: result.runNowRequestedAt }
      setExpiredRuns((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
      invalidate()
      toast.info('Disparo em preparação — a busca roda em segundo plano e você pode continuar usando.')
    },
    onError: (error) => {
      setConfirmRun(null)
      toast.error(toApiError(error).message)
    },
  })

  // Resultado do disparo manual: quando o pedido some e a execução manual chega
  // ao estado terminal, avisa o usuário (sucesso, pulado ou falha).
  useEffect(() => {
    if (!list?.items) return
    const next = { ...pendingRunsRef.current }
    if (Object.keys(next).length === 0) return
    const validIds = new Set(list.items.map((item) => item.autoOfferId))
    for (const id of Object.keys(next)) {
      if (!validIds.has(id)) delete next[id]
    }
    for (const item of list.items) {
      const requestedAt = next[item.autoOfferId]
      if (!requestedAt || item.runNowRequestedAt) continue
      const last = item.lastExecution
      if (!last || last.status === 'RUNNING') continue
      if (new Date(last.startedAt).getTime() < new Date(requestedAt).getTime()) continue
      delete next[item.autoOfferId]
      if (last.status === 'COMPLETED') {
        toast.success(`Disparo concluído — ${last.scheduledCount} envio(s) agendado(s).`)
      } else if (last.status === 'PARTIAL') {
        toast.warning(`Disparo parcial — ${last.scheduledCount} envio(s) agendado(s). Os demais não couberam nas cotas.`)
      } else if (last.status === 'SKIPPED') {
        toast.warning(last.error?.message ?? 'Disparo ignorado — nenhuma oferta elegível agora.')
      } else {
        toast.error(last.error?.message ?? 'O disparo falhou. Tente novamente.')
      }
    }
    pendingRunsRef.current = next
  }, [list])

  // Se o worker não concluir em 30 min, encerra a espera com aviso (o backend
  // ainda pode limpar o pedido pelo reaper, mas o usuário não fica sem retorno).
  useEffect(() => {
    const expire = () => {
      const now = Date.now()
      const expired = Object.entries(pendingRunsRef.current).filter(
        ([, requestedAt]) => now - new Date(requestedAt).getTime() > RUN_NOW_UI_TIMEOUT_MS,
      )
      if (expired.length === 0) return
      for (const [id] of expired) delete pendingRunsRef.current[id]
      setExpiredRuns((prev) => {
        const next = new Set(prev)
        for (const [id] of expired) next.add(id)
        return next
      })
      toast.warning('O disparo não foi concluído a tempo. Tente novamente.')
      void queryClient.invalidateQueries({ queryKey: ['auto-offers'] })
    }
    const initial = window.setTimeout(expire, 0)
    const timer = window.setInterval(expire, 30_000)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(timer)
    }
  }, [queryClient])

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
    categoriesCount: categoryIds.length,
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
    daysCount: days.length,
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
        ? offersStepError({ name, categoriesCount: categoryIds.length })
        : step === 2
          ? scheduleStepError({
              windowStart,
              windowEnd,
              minInterval,
              maxInterval,
              repeatDays,
              dailyPerGroup,
              startDate,
              endDate,
              daysCount: days.length,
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
        <Badge variant={activeCount >= maxActive ? 'warning' : 'info'}>
          {activeCount}/{maxActive} ativas
        </Badge>
      </div>

      <Tabs
        tabs={[
          { id: 'new', label: 'Nova automação' },
          { id: 'list', label: 'Minhas automações', count: list?.items.length ?? 0 },
        ]}
        active={tab}
        onChange={(id) => setTab(id === 'list' ? 'list' : 'new')}
      />

      {tab === 'new' ? (
        <Card className="overflow-hidden p-0">
          <div className="p-5 pb-4">
            <h2 className="text-lg font-semibold text-ink">Nova automação</h2>
            <div className="mt-4">
              <AutoOfferStepper step={step} onStepClick={goToStep} />
            </div>
          </div>

          <div className="space-y-5 px-5 pb-5">
            {step === 1 ? (
              <StepOffers
                name={name}
                onName={setName}
                marketplaces={capabilities?.marketplaces ?? []}
                selectedMarketplaces={marketplaces}
                onToggleMarketplace={(value) => {
                  resetPreview()
                  setMarketplaces(toggleInList(marketplaces, value))
                }}
                categoryOptions={categoryOptions}
                selectedCategories={categoryIds}
                onToggleCategory={(id) => {
                  resetPreview()
                  setCategoryIds(toggleInList(categoryIds, id))
                }}
                offersPerCategory={offersPerCategory}
                onOffersPerCategory={(value) => {
                  resetPreview()
                  setOffersPerCategory(value)
                }}
                criterion={criterion}
                onCriterion={(value) => {
                  resetPreview()
                  setCriterion(value)
                }}
              >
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
              </StepOffers>
            ) : step === 2 ? (
              <StepSchedule
                windowStart={windowStart}
                onWindowStart={setWindowStart}
                windowEnd={windowEnd}
                onWindowEnd={setWindowEnd}
                minInterval={minInterval}
                onMinInterval={setMinInterval}
                maxInterval={maxInterval}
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
                templateId={templateId}
                onTemplateId={setTemplateId}
                groups={accountGroups}
                groupIds={groupIds}
                onGroupIds={setGroupIds}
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
              ) : activeCount >= maxActive ? (
                <p className="text-sm text-warning">Você já tem {maxActive} automações ativas. Desative uma para criar outra.</p>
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
                {capabilities ? (
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <BarChart3 className="size-4 shrink-0" aria-hidden />
                    {capabilities.searchBudget.remaining <= 0
                      ? 'Orçamento de buscas do dia esgotado.'
                      : `${capabilities.searchBudget.limit - capabilities.searchBudget.remaining} de ${capabilities.searchBudget.limit} buscas usadas hoje`}
                  </div>
                ) : null}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto"
                    loading={startPreview.isPending || previewing}
                    disabled={categoryIds.length === 0 || (capabilities?.searchBudget.remaining ?? 1) <= 0 || previewing}
                    onClick={() => startPreview.mutate()}
                  >
                    <Eye className="size-4" aria-hidden />
                    {previewing ? 'Buscando…' : 'Pré-visualizar ofertas'}
                  </Button>
                  <Button className="w-full sm:w-auto" onClick={continueStep}>
                    Continuar
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                </div>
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
                  loading={create.isPending}
                  disabled={Boolean(blocking) || activeCount >= maxActive}
                  onClick={() => create.mutate()}
                >
                  <Sparkles className="size-4" aria-hidden />
                  Criar automação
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
              runPending={runNow.isPending && runNow.variables === autoOffer.autoOfferId}
              runExpired={expiredRuns.has(autoOffer.autoOfferId)}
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
            ? `"${confirmRun.name}" fará a busca em segundo plano e enviará nos grupos escolhidos, ignorando a antirrepetição e a janela de horário. A 1ª mensagem sai o mais rápido possível; as demais respeitam a cota do plano e o espaçamento entre grupos. O disparo pode ser pulado se não houver ofertas elegíveis ou se o orçamento diário de buscas acabar. Você poderá continuar usando o sistema.`
            : undefined
        }
        confirmLabel="Preparar disparo"
        loading={runNow.isPending && confirmRun !== null && runNow.variables === confirmRun.autoOfferId}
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
