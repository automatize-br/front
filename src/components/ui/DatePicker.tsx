import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

// ============================================================================
// DatePicker — calendário próprio da Vupia (sem seletor nativo). Painel `fixed`
// para não ser cortado pelo overflow do modal; datas em 'YYYY-MM-DD' (UTC).
// ============================================================================

const DAY_MS = 86_400_000
const PANEL_WIDTH = 296
const PANEL_MARGIN = 8
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

interface DateParts {
  year: number
  month: number
  day: number
}

interface DatePickerProps {
  /** Data no formato 'YYYY-MM-DD' ou '' quando vazia. */
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  label?: string
  hint?: string
  'aria-label'?: string
  placeholder?: string
  id?: string
}

function parseDayKey(key: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null
  return { year, month, day }
}

function addDays(key: string, days: number): string {
  const parts = parseDayKey(key)
  if (!parts) return key
  return new Date(Date.UTC(parts.year, parts.month, parts.day + days)).toISOString().slice(0, 10)
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatDisplay(value: string): string {
  if (!parseDayKey(value)) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`))
}

function monthStartKey(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
}

function monthEndKey(year: number, month: number): string {
  return new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10)
}

function panelPosition(rect: DOMRect, height: number): { top: number; left: number } {
  const fitsBelow = rect.bottom + PANEL_MARGIN + height <= window.innerHeight
  const top = fitsBelow
    ? rect.bottom + PANEL_MARGIN
    : Math.max(PANEL_MARGIN, rect.top - PANEL_MARGIN - height)
  const maxLeft = Math.max(PANEL_MARGIN, window.innerWidth - PANEL_WIDTH - PANEL_MARGIN)
  return { top, left: Math.min(Math.max(PANEL_MARGIN, rect.left), maxLeft) }
}

export default function DatePicker({
  value,
  onChange,
  min,
  max,
  label,
  hint,
  'aria-label': ariaLabel,
  placeholder = 'Escolher data',
  id,
}: DatePickerProps) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const pendingFocusRef = useRef<string | null>(null)

  const today = todayInSaoPaulo()
  const initialValue = parseDayKey(value) ? value : today
  const initialParts = parseDayKey(initialValue) ?? { year: 2000, month: 0, day: 1 }

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(initialParts.year)
  const [viewMonth, setViewMonth] = useState(initialParts.month)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const isOutOfRange = (key: string): boolean => Boolean((min && key < min) || (max && key > max))

  const cells = useMemo(() => {
    const first = Date.UTC(viewYear, viewMonth, 1)
    const offset = new Date(first).getUTCDay()
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(first + (index - offset) * DAY_MS)
      return {
        key: date.toISOString().slice(0, 10),
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() === viewMonth && date.getUTCFullYear() === viewYear,
      }
    })
  }, [viewYear, viewMonth])

  const selectedKey = parseDayKey(value) ? value : ''
  const display = formatDisplay(value)

  function validInitialFocus(): string {
    if (selectedKey && !isOutOfRange(selectedKey)) return selectedKey
    if (!isOutOfRange(today)) return today
    if (min && min > today) return min
    if (max && max < today) return max
    return today
  }

  function openPanel() {
    const focusKey = validInitialFocus()
    const parts = parseDayKey(focusKey)
    if (parts) {
      setViewYear(parts.year)
      setViewMonth(parts.month)
    }
    pendingFocusRef.current = focusKey
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) setPosition(panelPosition(rect, 360))
    setOpen(true)
  }

  function closePanel(restoreFocus = true) {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  function chooseDay(key: string) {
    if (isOutOfRange(key)) return
    onChange(key)
    closePanel()
  }

  useEffect(() => {
    if (!open) return
    function updatePosition() {
      const trigger = triggerRef.current
      const panel = panelRef.current
      if (!trigger || !panel) return
      setPosition(panelPosition(trigger.getBoundingClientRect(), panel.offsetHeight || 360))
    }
    updatePosition()
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const key = pendingFocusRef.current
    if (!key) return
    pendingFocusRef.current = null
    panelRef.current?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)?.focus()
  }, [open, viewYear, viewMonth])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function goToMonth(delta: number) {
    const date = new Date(Date.UTC(viewYear, viewMonth + delta, 1))
    setViewYear(date.getUTCFullYear())
    setViewMonth(date.getUTCMonth())
  }

  function focusDay(key: string) {
    const existing = panelRef.current?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)
    if (existing) {
      existing.focus()
      return
    }
    const parts = parseDayKey(key)
    if (!parts) return
    pendingFocusRef.current = key
    setViewYear(parts.year)
    setViewMonth(parts.month)
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closePanel()
      return
    }
    const deltas: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    const delta = deltas[event.key]
    if (delta === undefined) return
    const target = event.target as HTMLElement
    const key = target.dataset.day
    if (!key) return
    event.preventDefault()
    event.stopPropagation()
    const next = addDays(key, delta)
    if (isOutOfRange(next)) return
    focusDay(next)
  }

  const prevDisabled = Boolean(min && monthEndKey(viewYear, viewMonth - 1) < min)
  const nextDisabled = Boolean(max && monthStartKey(viewYear, viewMonth + 1) > max)

  return (
    <div>
      {label ? (
        <label htmlFor={triggerId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? closePanel() : openPanel())}
        className={`flex h-11 w-full items-center gap-2 rounded-lg border bg-surface px-3 text-left text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 ${
          open ? 'border-primary' : 'border-line-strong'
        }`}
      >
        <CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />
        <span className={`min-w-0 flex-1 truncate ${display ? 'text-ink' : 'text-muted'}`}>
          {display || placeholder}
        </span>
      </button>

      {open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Calendário"
          onKeyDown={handlePanelKeyDown}
          style={{ position: 'fixed', top: position.top, left: position.left }}
          className="z-[60] w-[296px] rounded-xl border border-line bg-surface p-3 shadow-pop"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Mês anterior"
                disabled={prevDisabled}
                onClick={() => goToMonth(-1)}
                className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Próximo mês"
                disabled={nextDisabled}
                onClick={() => goToMonth(1)}
                className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 justify-items-center">
            {WEEKDAYS.map((weekday, index) => (
              <span key={`${weekday}-${index}`} className="text-[11px] font-medium text-muted">
                {weekday}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 justify-items-center gap-y-0.5">
            {cells.map((cell) => {
              const selected = cell.key === selectedKey
              const isToday = cell.key === today
              const disabled = isOutOfRange(cell.key)
              return (
                <button
                  key={cell.key}
                  type="button"
                  data-day={cell.key}
                  disabled={disabled}
                  onClick={() => chooseDay(cell.key)}
                  className={`flex size-9 items-center justify-center rounded-lg text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                    selected
                      ? 'bg-primary font-semibold text-white'
                      : cell.inMonth
                        ? 'text-ink hover:bg-hover'
                        : 'text-muted/50 hover:bg-hover'
                  } ${isToday && !selected ? 'border border-primary/60 font-semibold' : ''}`}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex justify-between border-t border-line pt-2">
            <button
              type="button"
              disabled={isOutOfRange(today)}
              onClick={() => chooseDay(today)}
              className="rounded px-1 py-0.5 text-xs font-semibold text-primary transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-35"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => closePanel()}
              className="rounded px-1 py-0.5 text-xs text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              Fechar
            </button>
          </div>
        </div>
      ) : null}

      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
