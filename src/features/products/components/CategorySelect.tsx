import type { LucideIcon } from 'lucide-react'
import {
  Baby,
  BookOpen,
  Car,
  Dumbbell,
  Flame,
  Gamepad2,
  Headphones,
  HeartPulse,
  Laptop,
  PawPrint,
  PencilLine,
  Refrigerator,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Tag,
  Watch,
  Wrench,
} from 'lucide-react'
import Select from '../../../components/ui/Select.tsx'
import type { CategoryTreeNode } from '../../../types/marketplace.ts'

const ICONS: Record<string, LucideIcon> = {
  ofertas: Flame,
  eletronicos: Headphones,
  celulares: Smartphone,
  informatica: Laptop,
  games: Gamepad2,
  moda: Shirt,
  casa: Sofa,
  beleza: Sparkles,
  esportes: Dumbbell,
  infantil: Baby,
  automotivo: Car,
  pets: PawPrint,
  ferramentas: Wrench,
  mercado: ShoppingBasket,
  livros: BookOpen,
  acessorios: Watch,
  eletrodomesticos: Refrigerator,
  saude: HeartPulse,
  bebes: Baby,
  papelaria: PencilLine,
}

export default function CategorySelect({
  categories,
  tree = [],
  selected,
  onSelect,
  className,
}: {
  categories: Array<{ id: string; label: string }>
  tree?: CategoryTreeNode[]
  selected: string
  onSelect: (id: string) => void
  className?: string
}) {
  const options = (tree.length > 0
    ? [
        ...categories.filter((item) => item.id === 'ofertas'),
        ...tree.filter((node) => node.parent === null),
      ]
    : categories
  ).map((item) => {
    const Icon = ICONS[item.id] ?? Tag
    return {
      value: item.id,
      label: item.label,
      icon: (
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-hover text-primary">
          <Icon className="size-3.5" aria-hidden />
        </span>
      ),
    }
  })

  return (
    <Select
      aria-label="Categoria"
      options={options}
      value={selected}
      onChange={onSelect}
      placeholder="Todas as categorias"
      searchPlaceholder="Buscar categoria..."
      emptyMessage="Nenhuma categoria encontrada."
      className={className}
    />
  )
}
