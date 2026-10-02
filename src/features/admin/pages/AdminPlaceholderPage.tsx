import { Construction } from 'lucide-react'
import EmptyState from '../../../components/ui/EmptyState.tsx'

// Aba "Em breve" — mantém a arquitetura de abas do Painel Administrativo.
export default function AdminPlaceholderPage({ title }: { title: string }) {
  return (
    <EmptyState
      icon={Construction}
      title={`${title} — em breve`}
      description="Esta seção administrativa chega em uma próxima entrega."
    />
  )
}
