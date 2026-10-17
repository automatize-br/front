import type { LucideIcon } from 'lucide-react'
import {
  Baby,
  BookOpen,
  Car,
  Dumbbell,
  Flame,
  Gamepad2,
  Headphones,
  Laptop,
  PawPrint,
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
}

export default function CategorySelect({
  categories,
  selected,
  onSelect,
  className,
}: {
  categories: Array<{ id: string; label: string }>
  selected: string
  onSelect: (id: string) => void
  className?: string
}) {
  const options = categories.map((item) => {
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
