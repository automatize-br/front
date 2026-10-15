import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

export interface SearchSelectOption {
  value: string
  label: string
  icon?: ReactNode
  hint?: string
  disabled?: boolean
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export default function SearchSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Selecione',
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'Nada encontrado.',
  searchable = true,
  className = '',
}: {
  label: string
  options: SearchSelectOption[]
  value: string | null
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  searchable?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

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
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function toggle() {
    if (open) {
      setOpen(false)
      return
    }
    setTerm('')
    setActive(Math.max(0, options.findIndex((option) => option.value === value)))
    setOpen(true)
  }

  function choose(option: SearchSelectOption) {
    if (option.disabled) return
    onChange(option.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!open) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, filtered.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = filtered[active]
      if (option) choose(option)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={searchable ? undefined : activeId}
        onClick={toggle}
        onKeyDown={searchable ? undefined : onKeyDown}
        className={`flex h-11 w-full items-center gap-2 rounded-lg border bg-surface px-3 text-left text-sm text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${
          open ? 'border-primary' : 'border-line-strong'
        }`}
      >
        {current?.icon}
        <span className={`min-w-0 flex-1 truncate ${current ? '' : 'text-muted'}`}>{current?.label ?? placeholder}</span>
        <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open ? (
        <div className="absolute left-0 top-full z-50 mt-1 w-full min-w-56 rounded-lg border border-line bg-surface shadow-pop">
          {searchable ? (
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
                onKeyDown={onKeyDown}
                className="h-9 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none"
              />
            </div>
          ) : null}
          <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto p-1">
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
  )
}
