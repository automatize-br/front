import { useRef } from 'react'

// ============================================================================
// Tabs — abas controladas (padrão Vupia, sem dependências).
// ARIA tablist com contrato de teclado (roving tabIndex + setas ←/→/Home/End).
// ============================================================================

interface Tab {
  id: string
  label: string
  count?: number
}

interface TabsProps {
  tabs: Tab[]
  active: string
  onChange: (id: string) => void
  className?: string
}

export default function Tabs({ tabs, active, onChange, className = '' }: TabsProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  function focusTab(index: number): void {
    const bounded = (index + tabs.length) % tabs.length
    const tab = tabs[bounded]
    if (!tab) return
    onChange(tab.id)
    refs.current[tab.id]?.focus()
  }

  function onKeyDown(event: React.KeyboardEvent, index: number): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusTab(index + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusTab(index - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusTab(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusTab(tabs.length - 1)
    }
  }

  return (
    <div className={`flex gap-1 border-b border-line ${className}`} role="tablist">
      {tabs.map((tab, index) => {
        const isActive = tab.id === active
        return (
          <button
            key={tab.id}
            ref={(element) => {
              refs.current[tab.id] = element
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              isActive ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span className="ml-2 rounded-full bg-hover px-2 py-0.5 text-xs text-muted">{tab.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
