import { useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import InputField from '../../../components/ui/Input.tsx'
import CheckIndicator from './CheckIndicator.tsx'
import { normalizeSearch } from '../helpers.ts'

// ============================================================================
// GroupPicker — seleção de grupos com busca e paginação (componente burro).
// ============================================================================

interface GroupPickerItem {
  groupId: string
  name: string
  participantCount: number
}

interface GroupPickerProps {
  groups: GroupPickerItem[]
  selected: string[]
  onChange: (ids: string[]) => void
  pageSize?: number
}

function pageNumbers(totalPages: number, current: number): number[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)
  const start = Math.max(1, current - 2)
  const end = Math.min(totalPages, current + 2)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

export default function GroupPicker({ groups, selected, onChange, pageSize = 6 }: GroupPickerProps) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const term = normalizeSearch(search)
  const filtered = groups.filter((group) => normalizeSearch(group.name).includes(term))
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * pageSize
  const end = Math.min(start + pageSize, filtered.length)
  const visible = filtered.slice(start, end)
  const allSelected = filtered.length > 0 && filtered.every((group) => selected.includes(group.groupId))

  function toggleAll() {
    const ids = filtered.map((group) => group.groupId)
    if (allSelected) {
      onChange(selected.filter((id) => !ids.includes(id)))
      return
    }
    onChange([...selected, ...ids.filter((id) => !selected.includes(id))])
  }

  function toggleGroup(groupId: string) {
    onChange(selected.includes(groupId) ? selected.filter((id) => id !== groupId) : [...selected, groupId])
  }

  return (
    <div className="space-y-3">
      <InputField
        aria-label="Buscar grupo"
        placeholder="Buscar grupo pelo nome…"
        icon={<Search className="size-4" aria-hidden />}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          setPage(1)
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" role="checkbox" aria-checked={allSelected} data-testid="select-all" onClick={toggleAll} className="flex items-center gap-2 text-sm text-ink">
          <CheckIndicator checked={allSelected} />
          <span className="min-w-0 truncate">Selecionar todos os {filtered.length} grupos</span>
        </button>
        {selected.length > 0 ? (
          <button type="button" onClick={() => onChange([])} className="text-sm font-medium text-primary">
            Limpar seleção
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-line px-4 py-6 text-center text-sm text-muted">Nenhum grupo encontrado.</p>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {visible.map((group) => {
            const active = selected.includes(group.groupId)
            return (
              <button
                key={group.groupId}
                type="button"
                role="checkbox"
                aria-checked={active}
                data-testid={`group:${group.groupId}`}
                onClick={() => toggleGroup(group.groupId)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover ${active ? 'bg-primary/5' : ''}`}
              >
                <CheckIndicator checked={active} />
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{group.name}</span>
                <span className="shrink-0 text-xs text-muted">{group.participantCount} membros</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {filtered.length === 0 ? 0 : start + 1}–{end} de {filtered.length} grupos
        </span>
        {totalPages > 1 ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Página anterior"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
              className="flex size-8 items-center justify-center rounded-lg border border-line-strong text-ink transition-colors hover:bg-hover disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            {pageNumbers(totalPages, currentPage).map((number) => (
              <button
                key={number}
                type="button"
                aria-current={number === currentPage ? 'page' : undefined}
                onClick={() => setPage(number)}
                className={`size-8 rounded-lg border text-sm transition-colors ${
                  number === currentPage
                    ? 'border-primary bg-primary text-white'
                    : 'border-line-strong text-ink hover:bg-hover'
                }`}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              aria-label="Próxima página"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
              className="flex size-8 items-center justify-center rounded-lg border border-line-strong text-ink transition-colors hover:bg-hover disabled:opacity-40"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
