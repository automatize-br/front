import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

// ============================================================================
// DropdownMenu — menu de ações (padrão Vupia, sem dependências).
// Fecha com ESC ou clique fora (restaura o foco ao gatilho); navegação por
// teclado (↑/↓/Home/End). Os itens fecham o menu automaticamente ao selecionar.
// ============================================================================

const MenuCloseContext = createContext<() => void>(() => {})

interface DropdownTriggerProps {
  onClick: () => void
  'aria-expanded': boolean
  'aria-haspopup': 'menu'
  'aria-controls': string
}

interface DropdownMenuProps {
  trigger: (props: DropdownTriggerProps) => ReactNode
  children: ReactNode
  align?: 'start' | 'end'
  className?: string
}

export default function DropdownMenu({ trigger, children, align = 'end', className = '' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)
  const skipRestore = useRef(false)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    skipRestore.current = false
    previouslyFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const node = menuRef.current
    const items = () =>
      node ? Array.from(node.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])')) : []
    items()[0]?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // Tab fecha o menu e deixa o foco seguir o fluxo natural (sem restaurar)
        skipRestore.current = true
        setOpen(false)
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      const list = items()
      if (list.length === 0) return
      const index = list.indexOf(document.activeElement as HTMLElement)
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        list[index === -1 ? 0 : (index + 1) % list.length]?.focus()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        list[index === -1 ? list.length - 1 : (index - 1 + list.length) % list.length]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        list[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        list[list.length - 1]?.focus()
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
      if (!skipRestore.current) previouslyFocused.current?.focus()
    }
  }, [open])

  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({
        onClick: () => setOpen((current) => !current),
        'aria-expanded': open,
        'aria-haspopup': 'menu',
        'aria-controls': menuId,
      })}
      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          className={`absolute top-full z-50 mt-2 min-w-52 rounded-lg border border-line bg-surface p-1.5 shadow-pop ${
            align === 'end' ? 'right-0' : 'left-0'
          } ${className}`}
        >
          <MenuCloseContext.Provider value={() => setOpen(false)}>{children}</MenuCloseContext.Provider>
        </div>
      )}
    </div>
  )
}

interface DropdownMenuItemProps {
  onClick?: () => void
  icon?: LucideIcon
  danger?: boolean
  disabled?: boolean
  children: ReactNode
}

export function DropdownMenuItem({
  onClick,
  icon: Icon,
  danger = false,
  disabled = false,
  children,
}: DropdownMenuItemProps) {
  const close = useContext(MenuCloseContext)
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onClick?.()
        close()
      }}
      className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
        danger ? 'text-danger hover:bg-danger/5' : 'text-ink hover:bg-hover'
      }`}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      {children}
    </button>
  )
}
