import { AtSign, Camera, Music2, ShoppingBag, ThumbsUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { EngagementPlatform } from '../../types/engagement.ts'

export interface EngagementPlatformMeta {
  label: string
  description: string
  icon: LucideIcon
  iconClass: string
}

export const ENGAGEMENT_PLATFORM_META: Record<EngagementPlatform, EngagementPlatformMeta> = {
  instagram: {
    label: 'Instagram',
    description: 'Quem comentar recebe resposta pública e/ou mensagem no direct.',
    icon: Camera,
    iconClass: 'bg-pink-500/10 text-pink-600',
  },
  threads: {
    label: 'Threads',
    description: 'Quem responder seu post recebe resposta pública. A API do Threads não tem DM.',
    icon: AtSign,
    iconClass: 'bg-neutral-900/10 text-neutral-800',
  },
  facebook: {
    label: 'Facebook',
    description: 'Comentários da Página com resposta pública e private reply no Messenger.',
    icon: ThumbsUp,
    iconClass: 'bg-blue-600/10 text-blue-700',
  },
  tiktok: {
    label: 'TikTok',
    description: 'Comentários via TikTok API for Business. DM reativo quando disponível.',
    icon: Music2,
    iconClass: 'bg-slate-900/10 text-slate-800',
  },
  tiktok_shop: {
    label: 'TikTok Shop',
    description: 'Canal de loja: fora do escopo de comentários no V1 de engajamento.',
    icon: ShoppingBag,
    iconClass: 'bg-rose-500/10 text-rose-600',
  },
}
