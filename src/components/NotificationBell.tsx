import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationApi } from '../services/notificationApi.ts'
import Skeleton from './ui/Skeleton.tsx'
import { formatRelativeTime, notificationTone } from './notificationFormat.ts'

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
  const now = new Date()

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
          <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-plum">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          role="menu"
          aria-label="Notificações"
          className="fixed inset-x-3 top-[60px] z-50 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-ink">Notificações</span>
              {unread > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {unread === 1 ? '1 nova' : `${unread} novas`}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAll.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary"
              >
                <CheckCheck className="size-3.5" aria-hidden />
                Marcar todas como lidas
              </button>
            )}
          </div>

          <div className="max-h-[70vh] divide-y divide-line overflow-y-auto sm:max-h-[420px]">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-8 shrink-0 rounded-full!" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))
            ) : isError ? (
              <p className="py-8 text-center text-sm text-danger">Não foi possível carregar os avisos.</p>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-hover text-muted">
                  <Bell className="size-5" aria-hidden />
                </span>
                <span className="mt-3 text-sm font-medium text-ink">Tudo em dia</span>
                <span className="mt-1 text-xs text-muted">Nenhum aviso por aqui.</span>
              </div>
            ) : (
              items.map((item) => {
                const tone = notificationTone(item.type)
                const Icon = tone.icon
                return (
                  <button
                    key={item._id}
                    type="button"
                    role="menuitem"
                    onClick={() => !item.readAt && markRead.mutate(item._id)}
                    className={`relative flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-hover ${
                      item.readAt ? '' : 'bg-primary/[0.04]'
                    }`}
                  >
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tone.className}`}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 pr-4">
                      <span className="block break-words text-sm font-semibold leading-snug text-ink">{item.title}</span>
                      <span className="mt-0.5 block break-words text-[13px] leading-snug text-muted">{item.message}</span>
                      <span className="mt-1 block text-[11px] text-muted">{formatRelativeTime(item.createdAt, now)}</span>
                    </span>
                    {!item.readAt && (
                      <span className="absolute right-4 top-4 size-2 rounded-full bg-primary">
                        <span className="sr-only">Não lida</span>
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
