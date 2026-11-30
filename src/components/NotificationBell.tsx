import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationApi } from '../services/notificationApi.ts'

function formatWhen(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** Sino de avisos persistentes (limites, adiamentos, bloqueios). */
export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.list(15),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  useEffect(() => {
    if (!open) return
    const handler = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const unread = data?.unreadCount ?? 0
  const items = data?.items ?? []

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label="Notificações"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="notification-panel"
        title="Notificações"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/15"
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          role="menu"
          aria-label="Notificações"
          className="fixed inset-x-4 top-14 z-50 overflow-hidden rounded-xl border border-black/10 bg-white text-slate-800 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80"
        >
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-sm font-semibold">Notificações</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAll.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-plum hover:underline"
              >
                <CheckCheck className="size-3.5" aria-hidden />
                Marcar todas
              </button>
            )}
          </div>

          <div className="max-h-[70vh] overflow-y-auto sm:max-h-80">
            {isLoading ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">Carregando…</p>
            ) : isError ? (
              <p className="px-3 py-6 text-center text-sm text-red-600">Falha ao carregar os avisos.</p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">Nenhum aviso por aqui.</p>
            ) : (
              items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  role="menuitem"
                  onClick={() => !item.readAt && markRead.mutate(item._id)}
                  className={`flex w-full flex-col gap-0.5 border-b px-3 py-2 text-left last:border-b-0 hover:bg-slate-50 ${
                    item.readAt ? 'opacity-70' : 'bg-amber-50/40'
                  }`}
                >
                  <span className="break-words text-xs font-semibold">{item.title}</span>
                  <span className="break-words text-xs text-slate-600">{item.message}</span>
                  <span className="text-[10px] text-slate-400">{formatWhen(item.createdAt)}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
