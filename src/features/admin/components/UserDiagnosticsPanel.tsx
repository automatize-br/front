import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, Info, MessageSquareWarning, RefreshCw, WifiOff } from 'lucide-react'
import { adminApi } from '../../../services/adminApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import type { DiagnosticSeverity, IAdminUserDiagnostics } from '../../../types/admin.ts'

// ============================================================================
// Diagnóstico de disparo do usuário (admin, somente leitura).
// Responde na tela "por que não está enviando?" sem terminal:
//   veredito + cota por grupo + última execução + log de bloqueios + WhatsApp
//   + estado da senha/e-mails recentes.
// ============================================================================

const TONE: Record<DiagnosticSeverity, string> = {
  ok: 'border-success/30 bg-success/5 text-success',
  info: 'border-info/30 bg-info/5 text-info',
  warn: 'border-warning/30 bg-warning/5 text-warning',
  error: 'border-danger/30 bg-danger/5 text-danger',
}

const ICON: Record<DiagnosticSeverity, typeof CheckCircle2> = {
  ok: CheckCircle2,
  info: Info,
  warn: AlertTriangle,
  error: MessageSquareWarning,
}

function when(value: string | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

function clock(value: string | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function shortWhen(value: string | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusText(map: Record<string, number>): string {
  const entries = Object.entries(map)
  return entries.length === 0 ? '—' : entries.map(([status, total]) => `${status}=${total}`).join(' · ')
}

function Panel({ diagnostics }: { diagnostics: IAdminUserDiagnostics }) {
  const verdict = diagnostics.verdict
  const Icon = ICON[verdict.severity] ?? Info
  const quota = diagnostics.quota

  return (
    <div className="mt-6 space-y-4 border-t border-line pt-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink">Diagnóstico de disparo</h3>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <RefreshCw className="size-3" aria-hidden />
          {when(diagnostics.generatedAt)}
        </span>
      </div>

      <div className={`rounded-lg border px-3.5 py-3 ${TONE[verdict.severity]}`}>
        <p className="flex items-center gap-1.5 text-xs font-bold">
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {verdict.title}
          <span className="rounded bg-black/5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide">
            {verdict.code}
          </span>
        </p>
        <p className="mt-1 text-xs leading-relaxed">{verdict.message}</p>
        {verdict.nextAt ? (
          <p className="mt-1 text-[11px] font-semibold">Retomada prevista: {when(verdict.nextAt)}</p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line p-3">
          <p className="text-[11px] font-bold text-ink">Cota de hoje</p>
          <p className="mt-1 text-[11px] text-muted">
            Usuário: {quota.userTotal.total}/{quota.userTotal.limit || 'sem teto'} · Hora: {quota.hourly.used}/
            {quota.hourly.limit}
          </p>
          <div className="mt-2 max-h-44 overflow-y-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-muted">
                <tr>
                  <th className="py-1 font-medium">grupo</th>
                  <th className="py-1 text-right font-medium">usado</th>
                  <th className="py-1 text-right font-medium">próximo</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                {quota.groups.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-1 text-muted">sem grupos de automação</td>
                  </tr>
                ) : (
                  quota.groups.map((group) => (
                    <tr key={group.groupId} className="border-t border-line/60">
                      <td className="max-w-[10rem] truncate py-1 pr-2" title={group.name}>{group.name}</td>
                      <td className={`py-1 text-right font-semibold ${group.used >= group.limit ? 'text-danger' : 'text-ink'}`}>
                        {group.used}/{group.limit}
                      </td>
                      <td className="py-1 text-right text-muted">{clock(group.nextEligibleAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg border border-line p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-ink">
              <WifiOff className="size-3" aria-hidden /> WhatsApp
            </p>
            {diagnostics.accounts.length === 0 ? (
              <p className="mt-1 text-[11px] text-danger">nenhuma conta</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-[11px]">
                {diagnostics.accounts.map((account) => (
                  <li key={account.whatsappAccountId} className="flex items-center justify-between gap-2">
                    <span className="truncate text-ink">{account.name}</span>
                    <span className={account.status === 'CONNECTED' ? 'font-semibold text-success' : 'font-semibold text-danger'}>
                      {account.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-line p-3">
            <p className="flex items-center gap-1 text-[11px] font-bold text-ink">
              <Clock className="size-3" aria-hidden /> Últimas 24h
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Ofertas: {statusText(diagnostics.last24h.offers)}
            </p>
            <p className="text-[11px] text-muted">
              Agendadas/manuais: {statusText(diagnostics.last24h.scheduledMessages)}
            </p>
            <p className="text-[11px] text-muted">Último envio: {when(diagnostics.last24h.lastSentAt)}</p>
            {diagnostics.last24h.sendErrors.length > 0 ? (
              <ul className="mt-1 space-y-0.5 text-[11px] text-danger">
                {diagnostics.last24h.sendErrors.slice(0, 3).map((error) => (
                  <li key={`${error.code}:${error.message}`} className="truncate" title={error.message}>
                    {error.total}× {error.code}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="rounded-lg border border-line p-3">
            <p className="text-[11px] font-bold text-ink">Senha / acesso</p>
            <p className="mt-1 text-[11px] text-muted">
              Troca obrigatória: {diagnostics.password.mustChangePassword ? 'SIM' : 'não'} · Código de reset:{' '}
              {diagnostics.password.hasResetCode ? `válido até ${when(diagnostics.password.resetExpiresAt)}` : 'nenhum'}
            </p>
            {diagnostics.recentEmails.length > 0 ? (
              <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
                {diagnostics.recentEmails.slice(0, 3).map((email) => (
                  <li key={`${email.at}:${email.action}`} className="truncate">
                    {when(email.at)} · {email.template ?? '—'} · {email.action === 'email.sent' ? 'enviado' : 'FALHOU'}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-line p-3">
        <p className="text-[11px] font-bold text-ink">Últimas execuções da automação</p>
        <div className="mt-1 max-h-40 overflow-y-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="text-muted">
              <tr>
                <th className="py-1 font-medium">quando</th>
                <th className="py-1 font-medium">status</th>
                <th className="py-1 text-right font-medium">agendou</th>
                <th className="py-1 font-medium">motivo</th>
              </tr>
            </thead>
            <tbody className="text-ink">
              {diagnostics.recentExecutions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-1 text-muted">nenhuma execução registrada</td>
                </tr>
              ) : (
                diagnostics.recentExecutions.map((execution) => (
                  <tr key={`${execution.at}:${execution.autoOfferId}`} className="border-t border-line/60">
                    <td className="py-1 pr-2 whitespace-nowrap">{when(execution.at)}</td>
                    <td className="py-1 pr-2">{execution.status}</td>
                    <td className="py-1 pr-2 text-right">{execution.scheduledCount}</td>
                    <td className="py-1 text-muted">
                      {execution.code ? `${execution.code} — ` : ''}
                      {String(execution.message ?? '').slice(0, 70)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-line p-3">
        <p className="text-[11px] font-bold text-ink">Log de bloqueios (por hora)</p>
        <div className="mt-1 max-h-40 overflow-y-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="text-muted">
              <tr>
                <th className="py-1 font-medium">desde</th>
                <th className="py-1 font-medium">última</th>
                <th className="py-1 font-medium">código</th>
                <th className="py-1 text-right font-medium">ciclos</th>
                <th className="py-1 font-medium">motivo</th>
              </tr>
            </thead>
            <tbody className="text-ink">
              {diagnostics.healthEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-1 text-muted">nenhum bloqueio registrado</td>
                </tr>
              ) : (
                diagnostics.healthEvents.map((event) => (
                  <tr key={`${event.at}:${event.code}:${event.autoOfferId ?? ''}`} className="border-t border-line/60">
                    <td className="py-1 pr-2 whitespace-nowrap">{shortWhen(event.firstAt)}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">{shortWhen(event.at)}</td>
                    <td className="py-1 pr-2">{event.code}</td>
                    <td className="py-1 pr-2 text-right">{event.count}</td>
                    <td className="py-1 text-muted">{String(event.message ?? '').slice(0, 60)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {diagnostics.automations.length > 0 ? (
        <div className="rounded-lg border border-line p-3">
          <p className="text-[11px] font-bold text-ink">Automações</p>
          <ul className="mt-1 space-y-1 text-[11px]">
            {diagnostics.automations.map((automation) => (
              <li key={automation.autoOfferId} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className={automation.enabled ? 'font-semibold text-success' : 'font-semibold text-muted'}>
                  {automation.enabled ? 'LIGADA' : 'desligada'}
                </span>
                <span className="text-ink">{automation.name}</span>
                <span className="text-muted">{automation.window} · {automation.interval} · {automation.groupCount} grupo(s)</span>
                <span className="text-muted">próxima: {when(automation.nextRunAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {diagnostics.recentAlerts.length > 0 ? (
        <div className="rounded-lg border border-line p-3">
          <p className="text-[11px] font-bold text-ink">Alertas recentes (24h)</p>
          <ul className="mt-1 space-y-0.5 text-[11px]">
            {diagnostics.recentAlerts.map((alert) => (
              <li key={`${alert.at}:${alert.action}`} className="flex gap-2">
                <span className="whitespace-nowrap text-muted">{shortWhen(alert.at)}</span>
                <span className="font-medium text-ink">{alert.action}</span>
                <span className="truncate text-muted" title={alert.detail}>{alert.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export default function UserDiagnosticsPanel({ email }: { email: string }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'diagnostics', email],
    queryFn: () => adminApi.getDiagnostics(email),
    enabled: Boolean(email),
    staleTime: 30_000,
  })

  if (isLoading) return <p className="mt-6 text-xs text-muted">Carregando diagnóstico de disparo…</p>
  if (isError) {
    return (
      <p className="mt-6 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
        Não foi possível carregar o diagnóstico: {toApiError(error).message}
      </p>
    )
  }
  if (!data) return null
  return <Panel diagnostics={data} />
}
