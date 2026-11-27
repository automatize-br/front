import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Clock, Info, TrendingDown, TrendingUp, UserMinus, UserPlus, Users, UsersRound } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Select from '../../../components/ui/Select.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import type { SelectOption } from '../../../components/ui/Select.tsx'
import { groupApi } from '../../../services/whatsappApi.ts'
import { memberAnalyticsApi } from '../../../services/memberAnalyticsApi.ts'
import { formatDayShort, formatPercent, formatSigned, rangeFromPreset } from '../memberAnalysisData.ts'
import type { RangePreset } from '../memberAnalysisData.ts'
import KpiCard from '../components/KpiCard.tsx'
import GrowingGroupsCard from '../components/GrowingGroupsCard.tsx'
import {
  ExitRateChart,
  JoinsLeavesChart,
  NetChart,
  ParticipantsChart,
  WeekdayChart,
} from '../components/MemberCharts.tsx'

const PERIOD_OPTIONS: SelectOption[] = [
  { value: 'today', label: 'Hoje' },
  { value: 'yesterday', label: 'Ontem' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '90d', label: 'Últimos 90 dias' },
]

function participantsValue(participants: number | null): string {
  return participants === null ? '—' : participants.toLocaleString('pt-BR')
}

export default function MemberAnalysisPage() {
  const [groupId, setGroupId] = useState('all')
  const [preset, setPreset] = useState<RangePreset>('7d')
  const range = useMemo(() => rangeFromPreset(preset, new Date()), [preset])

  const { data: groupsData, isLoading: groupsLoading } = useQuery({
    queryKey: ['member-analysis-groups', 'selected'],
    queryFn: () => groupApi.list({ limit: 200, status: 'ACTIVE', sendOffers: true }),
  })
  const noSelectedGroups = !groupsLoading && (groupsData?.items.length ?? 0) === 0

  const groupOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'Todos os selecionados' },
      ...(groupsData?.items ?? []).map((group) => ({ value: group.groupId, label: group.name })),
    ],
    [groupsData],
  )

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['member-analysis', groupId, range.from, range.to],
    queryFn: () =>
      memberAnalyticsApi.get({
        ...(groupId === 'all' ? {} : { groupId }),
        from: range.from,
        to: range.to,
      }),
  })

  const netIcon = (data?.kpis.net ?? 0) < 0 ? TrendingDown : TrendingUp
  const netTone =
    (data?.kpis.net ?? 0) > 0 ? 'text-success' : (data?.kpis.net ?? 0) < 0 ? 'text-danger' : 'text-ink'
  const netCaption =
    data && data.kpis.netPercent !== null
      ? `${data.kpis.netPercent > 0 ? '+' : ''}${formatPercent(data.kpis.netPercent)} sobre a base inicial`
      : 'Sem base para comparar'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Análise de membros</h1>
          <p className="mt-1 text-sm text-muted">
            Veja como seus grupos crescem e acompanhe entradas e saídas.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
          <Select
            aria-label="Grupo"
            options={groupOptions}
            value={groupId}
            onChange={setGroupId}
            className="w-full sm:flex-1 lg:w-56"
          />
          <Select
            aria-label="Período"
            options={PERIOD_OPTIONS}
            value={preset}
            onChange={(value) => setPreset(value as RangePreset)}
            className="w-full sm:flex-1 lg:w-56"
          />
        </div>
      </div>

      {noSelectedGroups ? (
        <EmptyState
          icon={UsersRound}
          title="Nenhum grupo selecionado"
          description="A análise considera só os grupos com envio de ofertas ativo. Ative os grupos que você quer acompanhar em Meus grupos."
          action={
            <Link to="/sending-groups">
              <Button variant="outline">Ir para Meus grupos</Button>
            </Link>
          }
        />
      ) : isLoading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-[104px] rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-80 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        </>
      ) : isError || !data ? (
        <EmptyState
          icon={UsersRound}
          title="Não foi possível carregar a análise"
          description="Houve um erro ao buscar os dados. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={Users}
              label="Participantes atuais"
              value={participantsValue(data.kpis.participants)}
              caption="Contagem atual no WhatsApp"
            />
            <KpiCard
              icon={UserPlus}
              label="Entradas no período"
              value={data.kpis.joins.toLocaleString('pt-BR')}
              caption="Novas participações"
            />
            <KpiCard
              icon={UserMinus}
              label="Saídas no período"
              value={data.kpis.leaves.toLocaleString('pt-BR')}
              caption="Participações encerradas"
            />
            <KpiCard
              icon={netIcon}
              label="Crescimento líquido"
              value={formatSigned(data.kpis.net)}
              caption={netCaption}
              valueClassName={netTone}
            />
          </div>

          {data.monitoringSince === null ? (
            <Card className="grid place-items-center px-6 py-12 text-center">
              <div className="flex flex-col items-center gap-2">
                <span className="grid size-10 place-items-center rounded-full bg-hover">
                  <Clock className="size-5 text-muted" aria-hidden />
                </span>
                <p className="text-sm font-medium text-ink">Ainda estamos coletando os dados</p>
                <p className="max-w-md text-xs text-muted">
                  A análise começa a partir do primeiro registro dos seus grupos. Volte amanhã para ver a
                  evolução.
                </p>
              </div>
            </Card>
          ) : (
            <>
              {data.monitoringSince > data.from ? (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <Info className="size-3.5 shrink-0" aria-hidden />
                  Coletando dados desde {formatDayShort(data.monitoringSince)}. Dias anteriores aparecem em branco.
                </p>
              ) : null}

              <div className="grid gap-4 lg:grid-cols-2">
                <ParticipantsChart series={data.series} />
                <JoinsLeavesChart series={data.series} />
                <NetChart series={data.series} />
                <ExitRateChart series={data.series} />
              </div>

              <div className={`grid gap-4 ${groupId === 'all' ? 'lg:grid-cols-2' : ''}`}>
                {groupId === 'all' ? <GrowingGroupsCard groups={data.groups} /> : null}
                <WeekdayChart weekdays={data.weekdays} />
              </div>
            </>
          )}

          <p className="text-xs text-muted">Uma pessoa em dois grupos conta como duas participações.</p>
        </>
      )}
    </div>
  )
}
