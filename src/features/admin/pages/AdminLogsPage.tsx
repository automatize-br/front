import { Fragment, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ScrollText, Search } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import Button from '../../../components/ui/Button.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import { adminApi } from '../../../services/adminApi.ts'

// ============================================================================
// Auditoria (admin-only) — exploração da trilha de logs (tb_auditLogs):
// busca + filtros (escopo/severidade) + paginação + detalhes expansíveis.
// ============================================================================

const SEVERITY_VARIANT: Record<string, 'info' | 'warning' | 'danger' | 'neutral'> = {
  INFO: 'info',
  WARN: 'warning',
  ERROR: 'danger',
  CRITICAL: 'danger',
}

const SCOPE_LABELS: Record<string, string> = {
  payment: 'Pagamento',
  subscription: 'Assinatura',
  access: 'Acesso',
  admin: 'Administração',
  email: 'E-mail',
}

const SEVERITY_OPTIONS = [
  { value: '', label: 'Todas as severidades' },
  { value: 'INFO', label: 'INFO' },
  { value: 'WARN', label: 'WARN' },
  { value: 'ERROR', label: 'ERROR' },
  { value: 'CRITICAL', label: 'CRITICAL' },
]

const SCOPE_OPTIONS = [
  { value: '', label: 'Todos os escopos' },
  ...Object.entries(SCOPE_LABELS).map(([value, label]) => ({ value, label })),
]

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('pt-BR')
}

/** Evento da PerfectPay referenciado no metadata da auditoria (se houver). */
function perfectpayEventIdOf(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const id = (metadata as Record<string, unknown>)['perfectpayEventId']
  return typeof id === 'string' && id ? id : null
}

const JSON_BOX = 'overflow-x-auto rounded-lg border border-line bg-surface p-3 text-[11px] leading-4 text-muted'

/** Carrega (sob demanda) o PAYLOAD COMPLETO de entrada do evento da PerfectPay. */
function PerfectpayPayload({ eventId }: { eventId: string }) {
  const [enabled, setEnabled] = useState(false)
  const { data, isFetching, isError } = useQuery({
    queryKey: ['admin', 'perfectpay-event', eventId],
    queryFn: () => adminApi.getPerfectpayEvent(eventId),
    enabled,
  })

  return (
    <div className="mt-3">
      <Button variant="outline" onClick={() => setEnabled(true)} disabled={enabled && isFetching}>
        {enabled && isFetching ? 'Carregando payload…' : 'Ver payload completo (PerfectPay)'}
      </Button>
      {isError ? <p className="mt-2 text-xs text-danger">Não foi possível carregar o payload.</p> : null}
      {data ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted">
            code: <code className="font-mono">{data.code ?? '—'}</code> · status: {data.saleStatusEnum ?? '—'} (
            {data.saleStatusDetail ?? '—'}) · estado: {data.status} · motivo: {data.error ?? '—'}
          </p>
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">payload (allowlist, sem PII sensível)</p>
            <pre className={JSON_BOX}>{JSON.stringify(data.payload, null, 2)}</pre>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">
              rawPayload — entrada crua do postback (sem token) · contém PII (nome/CPF/telefone)
            </p>
            <pre className={JSON_BOX}>{JSON.stringify(data.rawPayload, null, 2)}</pre>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default function AdminLogsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState('')
  const [severity, setSeverity] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<string | null>(null)
  const limit = 20

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit-logs', { search, scope, severity, page }],
    queryFn: () =>
      adminApi.listAuditLogs({
        page,
        limit,
        ...(search ? { search } : {}),
        ...(scope ? { scope } : {}),
        ...(severity ? { severity } : {}),
      }),
  })

  const logs = data?.items ?? []
  const totalPages = data?.totalPages ?? 1

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink">Auditoria</h1>
        <p className="mt-1 text-sm text-muted">
          Trilha completa de eventos — pagamentos (PerfectPay), assinaturas, acessos e ações administrativas.
        </p>
      </div>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-52 flex-1">
          <InputField
            placeholder="Buscar por ação, escopo ou usuário..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                setPage(1)
                setSearch(searchInput.trim())
              }
            }}
            icon={<Search className="size-4" aria-hidden />}
          />
        </div>
        <Select
          aria-label="Filtrar por escopo"
          className="h-11"
          value={scope}
          onChange={(event) => {
            setPage(1)
            setScope(event.target.value)
          }}
          options={SCOPE_OPTIONS}
        />
        <Select
          aria-label="Filtrar por severidade"
          className="h-11"
          value={severity}
          onChange={(event) => {
            setPage(1)
            setSeverity(event.target.value)
          }}
          options={SEVERITY_OPTIONS}
        />
        <Button
          onClick={() => {
            setPage(1)
            setSearch(searchInput.trim())
          }}
        >
          Pesquisar
        </Button>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-9 animate-pulse rounded bg-hover" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nenhum log encontrado" description="Ajuste a busca ou os filtros." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Quando</th>
                  <th className="px-4 py-3 font-semibold">Escopo</th>
                  <th className="px-4 py-3 font-semibold">Ação</th>
                  <th className="px-4 py-3 font-semibold">Severidade</th>
                  <th className="px-4 py-3 font-semibold">Usuário / Ator</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const open = expanded === log.auditLogId
                  return (
                    <Fragment key={log.auditLogId}>
                      <tr className="border-b border-line/60 align-top hover:bg-hover/40">
                        <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(log.createdAt)}</td>
                        <td className="px-4 py-3 text-ink">{SCOPE_LABELS[log.scope] ?? log.scope}</td>
                        <td className="px-4 py-3">
                          <code className="font-mono text-xs text-ink">{log.action}</code>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={SEVERITY_VARIANT[log.severity] ?? 'neutral'}>{log.severity}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-muted">{log.userId ?? log.actor ?? '—'}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            title="Ver detalhes"
                            aria-label="Ver detalhes do log"
                            onClick={() => setExpanded(open ? null : log.auditLogId)}
                            className="rounded-lg p-1.5 text-muted hover:bg-hover"
                          >
                            <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="border-b border-line/60 bg-canvas/40">
                          <td colSpan={6} className="px-4 py-3">
                            <pre className={JSON_BOX}>
                              {JSON.stringify(
                                { before: log.before, after: log.after, metadata: log.metadata, ip: log.ip, userAgent: log.userAgent },
                                null,
                                2,
                              )}
                            </pre>
                            {perfectpayEventIdOf(log.metadata) ? (
                              <PerfectpayPayload eventId={perfectpayEventIdOf(log.metadata) as string} />
                            ) : null}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {data && (
        <div className="flex items-center justify-between text-sm text-muted">
          <span>
            {data.total} evento(s) · Página {data.page} de {Math.max(totalPages, 1)}
          </span>
          {totalPages > 1 && (
            <div className="flex gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                Anterior
              </Button>
              <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
                Próximo
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
