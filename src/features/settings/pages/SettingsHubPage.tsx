import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Eye,
  Globe,
  Layers,
  Settings2,
  FileText,
  Share2,
  Store,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Card from '../../../components/ui/Card.tsx'
import Badge from '../../../components/ui/Badge.tsx'

// ============================================================================
// Hub de Configurações — referência FRONT/docs/001.png (grid de cards).
// Nesta fase os cards de features futuras ficam em estado "Em breve";
// Perfil e Assinatura são acessíveis pelo menu do usuário.
// ============================================================================

interface SettingsCard {
  title: string
  description: string
  icon: LucideIcon
  iconClass: string
  available: boolean
  to?: string
  badge?: string
}

const SETTINGS_CARDS: SettingsCard[] = [
  {
    title: 'Disparo Automático',
    description: 'Configure o disparo automático',
    icon: Layers,
    iconClass: 'bg-primary/10 text-primary',
    available: true,
    to: '/settings/automatic-dispatch',
  },
  {
    title: 'Grupo de Automação',
    description: 'Configure um grupo para comandos rápidos',
    icon: Users,
    iconClass: 'bg-primary/10 text-primary',
    available: true,
    to: '/settings/automation-group',
  },
  {
    title: 'Site',
    description: 'Personalize seu site, domínio e SEO',
    icon: Globe,
    iconClass: 'bg-warning/15 text-warning',
    available: false,
  },
  {
    title: 'Templates',
    description: 'Gerencie templates de mensagem',
    icon: FileText,
    iconClass: 'bg-primary/10 text-primary',
    available: true,
    to: '/settings/templates',
  },
  {
    title: 'Plataformas',
    description: 'Integrações com marketplaces',
    icon: Store,
    iconClass: 'bg-danger/10 text-danger',
    available: true,
    to: '/settings/platforms',
  },
  {
    title: 'Redes Sociais',
    description: 'Instagram, TikTok, TikTok Shop e Facebook — produto separado',
    icon: Share2,
    iconClass: 'bg-primary/10 text-primary',
    available: true,
    to: '/social',
    badge: 'Add-on',
  },
  {
    title: 'Monitoramento Automático',
    description: 'Configure o monitoramento automático',
    icon: Eye,
    iconClass: 'bg-primary/10 text-primary',
    available: false,
  },
  {
    title: 'Configurações Avançadas',
    description: 'Gerencie filtros avançados',
    icon: Settings2,
    iconClass: 'bg-primary/10 text-primary',
    available: false,
  },
]

export default function SettingsHubPage() {
  const navigate = useNavigate()

  function handleCardClick(card: SettingsCard) {
    if (!card.available || !card.to) {
      toast.info(`"${card.title}" chega em uma próxima fase do plano de implementação.`)
      return
    }
    navigate(card.to)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Configurações</h1>
        <p className="mt-1 text-sm text-muted">
          Central de configuração da sua operação. Perfil e Assinatura ficam no menu do usuário
          (avatar no canto superior direito).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SETTINGS_CARDS.map((card) => {
          const Icon = card.icon
          return (
            <Card
              key={card.title}
              role="button"
              tabIndex={0}
              onClick={() => handleCardClick(card)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') handleCardClick(card)
              }}
              className={`cursor-pointer p-5 transition-shadow hover:shadow-pop ${!card.available ? 'opacity-80' : ''}`}
            >
              <div className="flex items-start justify-between">
                <span className={`flex size-10 items-center justify-center rounded-lg ${card.iconClass}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {!card.available && <Badge variant="warning">Em breve</Badge>}
                {card.available && card.badge && <Badge variant="info">{card.badge}</Badge>}
              </div>
              <h2 className="mt-3 text-sm font-bold text-ink">{card.title}</h2>
              <p className="mt-1 text-xs text-muted">{card.description}</p>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
