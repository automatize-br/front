import { Camera, Music2, ShoppingBag, ThumbsUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SocialPlatform } from '../../types/social.ts'

export interface SocialPlatformMeta {
  label: string
  description: string
  icon: LucideIcon
  iconClass: string
}

export const SOCIAL_PLATFORM_META: Record<SocialPlatform, SocialPlatformMeta> = {
  instagram: {
    label: 'Instagram',
    description: 'Feed, carrossel, Reels e Stories. Não há link clicável: use “link na bio”.',
    icon: Camera,
    iconClass: 'bg-pink-500/10 text-pink-600',
  },
  tiktok: {
    label: 'TikTok',
    description: 'Vídeo vertical 9:16. Rascunho na inbox ou publicação direta após auditoria.',
    icon: Music2,
    iconClass: 'bg-slate-900/10 text-slate-800',
  },
  tiktok_shop: {
    label: 'TikTok Shop',
    description: 'Vídeo com produto ancorado e link nativo de afiliado.',
    icon: ShoppingBag,
    iconClass: 'bg-rose-500/10 text-rose-600',
  },
  facebook: {
    label: 'Facebook',
    description: 'Link post com preview clicável e agendamento nativo.',
    icon: ThumbsUp,
    iconClass: 'bg-blue-600/10 text-blue-700',
  },
}
