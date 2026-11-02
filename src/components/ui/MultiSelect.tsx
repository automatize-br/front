import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

// ============================================================================
// MultiSelect — dropdown que permite selecionar VÁRIOS itens (com busca e
// "selecionar todos/limpar"). Substitui a parede de chips quando a lista é
// grande (ex.: grupos de destino). Fecha ao clicar fora.
//
// Acessibilidade (teclado): o gatilho abre com Enter/Espaço/↓; com o painel
// aberto, a busca recebe o foco e navega-se com ↑/↓/Home/End, Enter/Espaço
// alterna a opção ativa e Escape fecha. Opções têm `role=option` +
// `aria-selected` e são referenciadas por `aria-activedescendant`.
// ============================================================================

export interface MultiSelectOption {
  value: string
  label: string
  icon?: ReactNode
  hint?: string
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export default function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = 'Selecionar…',
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Nada encontrado.',
  maxChips = 2,
  className = '',
  placement = 'bottom',
  testId,
}: {
  label: string
  options: MultiSelectOption[]
  selected: string[]
  onChange: (selected: string[]) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  maxChips?: number
  className?: string
  placement?: 'bottom' | 'top'
  testId?: string
}) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

  const selectedSet = useMemo(() => new Set(selected), [selected])
  const filtered = useMemo(() => {
    const search = normalize(term.trim())
    return search ? options.filter((option) => normalize(option.label).includes(search)) : options
  }, [options, term])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open])

  function toggleValue(value: string): void {
    onChange(selectedSet.has(value) ? selected.filter((item) => item !== value) : [...selected, value])
  }

  function openPanel(): void {
    setTerm('')
    setActive(Math.max(0, options.findIndex((option) => selectedSet.has(option.value))))
    setOpen(true)
  }

  function closePanel(): void {
    setOpen(false)
    triggerRef.current?.focus()
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPanel()
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, filtered.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActive(Math.max(0, filtered.length - 1))
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const option = filtered[active]
      if (option) toggleValue(option.value)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closePanel()
    }
  }

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined
  const selectedLabels = options.filter((option) => selectedSet.has(option.value)).map((option) => option.label)
  const summary =
    selected.length === 0
      ? placeholder
      : selected.length <= maxChips
        ? selectedLabels.join(', ')
        : `${selectedLabels.slice(0, maxChips).join(', ')} +${selected.length - maxChips}`

  return (
    <div ref={rootRef} className={`relative w-full ${className}`} data-testid={testId}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openPanel())}
        onKeyDown={onTriggerKeyDown}
        className={`flex min-h-11 w-full items-center gap-2 rounded-lg border bg-surface px-3 py-2 text-left text-sm text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${
          open ? 'border-primary' : 'border-line-strong'
        }`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected.length ? '' : 'text-muted'}`}>{summary}</span>
        <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div
          className={`absolute left-0 z-50 w-full min-w-64 rounded-lg border border-line bg-surface shadow-pop ${
            placement === 'top' ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          <div className="relative border-b border-line p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-label={searchPlaceholder}
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={activeId}
              placeholder={searchPlaceholder}
              value={term}
              onChange={(event) => {
                setTerm(event.target.value)
                setActive(0)
              }}
              onKeyDown={onSearchKeyDown}
              className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-xs">
            <button type="button" className="text-primary hover:underline" onClick={() => onChange(options.map((option) => option.value))}>
              Selecionar todos
            </button>
            <button type="button" className="text-muted hover:underline" onClick={() => onChange([])}>
              Limpar
            </button>
          </div>
          <ul ref={listRef} id={listId} role="listbox" aria-multiselectable="true" aria-label={label} className="max-h-72 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-sm text-muted">
                {emptyMessage}
              </li>
            ) : (
              filtered.map((option, index) => {
                const isSelected = selectedSet.has(option.value)
                return (
                  <li
                    key={option.value}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onPointerEnter={() => setActive(index)}
                    onClick={() => toggleValue(option.value)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink ${
                      index === active ? 'bg-hover' : ''
                    }`}
                  >
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                        isSelected ? 'border-primary bg-primary text-white' : 'border-line-strong'
                      }`}
                    >
                      {isSelected ? <Check className="size-3" aria-hidden /> : null}
                    </span>
                    {option.icon}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint ? <span className="block truncate text-[11px] text-muted">{option.hint}</span> : null}
                    </span>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
