import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

// ============================================================================
// Select — dropdown único do app (visual de "Buscar na Web"): gatilho com
// borda/ícone + painel com busca automática em listas com mais de 8 itens.
// Substitui o <select> nativo e o SearchSelect; fecha ao clicar fora e Escape
// devolve o foco ao gatilho.
//
// Acessibilidade (teclado): o gatilho abre com Enter/Espaço/↓/↑; com o painel
// aberto, navega-se com ↑/↓/Home/End e Enter escolhe (no próprio gatilho sem
// busca, no input quando há busca) e Escape fecha. Opções têm `role=option` +
// `aria-selected` e são referenciadas por `aria-activedescendant`.
// ============================================================================

export interface SelectOption {
  value: string
  label: string
  icon?: ReactNode
  hint?: string
  disabled?: boolean
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

interface SelectProps {
  options: SelectOption[]
  value: string | null
  onChange: (value: string) => void
  label?: string
  'aria-label'?: string
  id?: string
  placeholder?: string
  searchable?: boolean
  searchPlaceholder?: string
  emptyMessage?: string
  disabled?: boolean
  error?: string
  hint?: string
  className?: string
}

export default function Select({
  options,
  value,
  onChange,
  label,
  'aria-label': ariaLabel,
  id,
  placeholder = 'Selecione',
  searchable,
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'Nada encontrado.',
  disabled = false,
  error,
  hint,
  className = '',
}: SelectProps) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const listId = useId()
  const isSearchable = searchable ?? options.length > 8

  const current = options.find((option) => option.value === value)
  const filtered = useMemo(() => {
    const search = normalize(term.trim())
    if (!search) return options
    return options.filter((option) => normalize(option.label).includes(search))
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

  function openPanel() {
    if (disabled) return
    const selectedIndex = options.findIndex((option) => option.value === value)
    const firstEnabled = options.findIndex((option) => !option.disabled)
    setTerm('')
    setActive(selectedIndex >= 0 ? selectedIndex : Math.max(0, firstEnabled))
    setOpen(true)
  }

  function toggle() {
    if (disabled) return
    if (open) {
      setOpen(false)
      return
    }
    openPanel()
  }

  function closePanel() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  function choose(option: SelectOption) {
    if (option.disabled) return
    onChange(option.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function onListKeyDown(event: KeyboardEvent<HTMLElement>) {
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
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = filtered[active]
      if (option) choose(option)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closePanel()
    }
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openPanel()
      }
      return
    }
    if (!isSearchable) onListKeyDown(event)
  }

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined
  const accessibleName = ariaLabel ?? label

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={triggerId} className="text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div ref={rootRef} className="relative w-full">
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          aria-label={accessibleName}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={isSearchable ? undefined : activeId}
          aria-invalid={Boolean(error) || undefined}
          disabled={disabled}
          onClick={toggle}
          onKeyDown={onTriggerKeyDown}
          onKeyUp={(event) => {
            if (event.key === ' ') event.preventDefault()
          }}
          className={`flex h-11 w-full items-center gap-2 rounded-lg border bg-surface px-3 text-left text-sm text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60 ${
            error ? 'border-danger' : open ? 'border-primary' : 'border-line-strong'
          }`}
        >
          {current?.icon}
          <span className={`min-w-0 flex-1 truncate ${current ? '' : 'text-muted'}`}>{current?.label ?? placeholder}</span>
          <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        {open ? (
          <div className="absolute left-0 top-full z-50 mt-1 w-full min-w-56 rounded-lg border border-line bg-surface shadow-pop">
            {isSearchable ? (
              <div className="relative border-b border-line p-2">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  autoFocus
                  type="text"
                  role="combobox"
                  aria-label={searchPlaceholder}
                  aria-expanded
                  aria-controls={listId}
                  aria-activedescendant={activeId}
                  placeholder={searchPlaceholder}
                  value={term}
                  onChange={(event) => {
                    setTerm(event.target.value)
                    setActive(0)
                  }}
                  onKeyDown={onListKeyDown}
                  className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none"
                />
              </div>
            ) : null}
            <ul ref={listRef} id={listId} role="listbox" aria-label={accessibleName} className="max-h-72 overflow-y-auto p-1">
              {filtered.length === 0 ? (
                <li className="px-3 py-2 text-sm text-muted">{emptyMessage}</li>
              ) : (
                filtered.map((option, index) => {
                  const isSelected = option.value === value
                  return (
                    <li
                      key={option.value}
                      id={`${listId}-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={option.disabled || undefined}
                      onPointerEnter={() => setActive(index)}
                      onClick={() => choose(option)}
                      className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${
                        option.disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
                      } ${index === active && !option.disabled ? 'bg-hover' : ''} ${isSelected ? 'font-semibold text-ink' : 'text-ink/85'}`}
                    >
                      {option.icon}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{option.label}</span>
                        {option.hint ? <span className="block truncate text-[11px] font-normal text-muted">{option.hint}</span> : null}
                      </span>
                      {isSelected ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        ) : null}
      </div>
      {error ? (
        <span className="text-xs text-danger">{error}</span>
      ) : hint ? (
        <span className="text-xs text-muted">{hint}</span>
      ) : null}
    </div>
  )
}
