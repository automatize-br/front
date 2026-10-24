import {
  Baby,
  BookOpen,
  Car,
  Dumbbell,
  Gamepad2,
  HeartPulse,
  House,
  Laptop,
  Monitor,
  PawPrint,
  PencilLine,
  Refrigerator,
  Shirt,
  ShoppingCart,
  Smartphone,
  SprayCan,
  Tag,
  Watch,
  Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// ============================================================================
// Ícones por categoria canônica (fallback: Tag).
// ============================================================================

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  eletronicos: Monitor,
  celulares: Smartphone,
  informatica: Laptop,
  games: Gamepad2,
  moda: Shirt,
  casa: House,
  beleza: SprayCan,
  esportes: Dumbbell,
  infantil: Baby,
  automotivo: Car,
  pets: PawPrint,
  ferramentas: Wrench,
  mercado: ShoppingCart,
  livros: BookOpen,
  acessorios: Watch,
  eletrodomesticos: Refrigerator,
  saude: HeartPulse,
  bebes: Baby,
  papelaria: PencilLine,
  ofertas: Tag,
}

export function categoryIcon(id: string): LucideIcon {
  return CATEGORY_ICONS[id] ?? Tag
}
