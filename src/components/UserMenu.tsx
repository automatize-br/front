import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ChevronDown, Lock, LogOut, ShieldCheck, Users } from 'lucide-react'
import { useAuthenticationStore } from '../stores/authenticationStore.ts'

// ============================================================================
// Menu do usuário (dropdown do avatar) — estrutura clonada da referência
// (FRONT/docs/001.png):
//   Perfil → Configurações → Assinatura → divisor → Comunidade (locked)
//   → divisor → Sair (vermelho)
// ============================================================================

export default function UserMenu() {
  const navigate = useNavigate()
  const user = useAuthenticationStore((state) => state.user)
  const logout = useAuthenticationStore((state) => state.logout)

  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Fecha ao clicar fora
  useEffect(() => {
    if (!open) return
    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [open])

  const initials = `${user?.name?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase()

  function goTo(path: string) {
    setOpen(false)
    navigate(path)
  }

  async function handleLogout() {
    setOpen(false)
    await logout()
    toast.success('Sessão encerrada. Até logo!')
    navigate('/login', { replace: true })
  }

  const itemClass =
    'flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-ink transition-colors hover:bg-hover'

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-white/10"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu do usuário"
      >
        <span className="relative flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
          {initials || '?'}
          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-plum bg-whatsapp" />
        </span>
        <span className="hidden max-w-32 truncate text-sm font-medium text-white sm:block">
          {user ? `${user.name} ${user.lastName}` : ''}
        </span>
        <ChevronDown className={`size-4 text-white/60 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-lg bg-surface py-1.5 shadow-pop"
          role="menu"
        >
          <div className="border-b border-line px-4 pb-2.5 pt-1">
            <p className="truncate text-sm font-semibold text-ink">
              {user ? `${user.name} ${user.lastName}` : ''}
            </p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>

          <button type="button" className={itemClass} role="menuitem" onClick={() => goTo('/account')}>
            Perfil
          </button>
          <button type="button" className={itemClass} role="menuitem" onClick={() => goTo('/settings')}>
            Configurações
          </button>
          <button type="button" className={itemClass} role="menuitem" onClick={() => goTo('/subscription')}>
            Assinatura
          </button>

          <div className="my-1.5 h-px bg-line" role="separator" />

          <button
            type="button"
            className={`${itemClass} cursor-not-allowed text-muted`}
            role="menuitem"
            disabled
            title="Disponível em uma próxima fase"
          >
            <Users className="size-4" aria-hidden />
            Comunidade
            <Lock className="ml-auto size-3.5" aria-hidden />
          </button>

          {user?.level === 'admin' && (
            <>
              <div className="my-1.5 h-px bg-line" role="separator" />
              <button type="button" className={itemClass} role="menuitem" onClick={() => goTo('/admin')}>
                <ShieldCheck className="size-4" aria-hidden />
                Administração
              </button>
            </>
          )}

          <div className="my-1.5 h-px bg-line" role="separator" />

          <button
            type="button"
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-semibold text-danger transition-colors hover:bg-danger/5"
            role="menuitem"
            onClick={() => void handleLogout()}
          >
            <LogOut className="size-4" aria-hidden />
            Sair
          </button>
        </div>
      )}
    </div>
  )
}
