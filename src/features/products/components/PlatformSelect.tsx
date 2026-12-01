import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import MarketplaceLogo from './MarketplaceLogo.tsx'
import Select from '../../../components/ui/Select.tsx'

export interface PlatformOption {
  marketplace: Marketplace
  enabled: boolean
  hint: string
}

export default function PlatformSelect({
  platforms,
  selected,
  onSelect,
  className,
}: {
  platforms: PlatformOption[]
  selected: Marketplace | null
  onSelect: (marketplace: Marketplace) => void
  className?: string
}) {
  const options = platforms.map((item) => ({
    value: item.marketplace,
    label: MARKETPLACE_LABELS[item.marketplace],
    hint: item.hint,
    disabled: !item.enabled,
    icon: <MarketplaceLogo marketplace={item.marketplace} className="size-7" />,
  }))

  return (
    <Select
      aria-label="Plataforma"
      options={options}
      value={selected}
      onChange={(value) => onSelect(value as Marketplace)}
      placeholder="Selecione a plataforma"
      searchPlaceholder="Buscar plataforma..."
      emptyMessage="Nenhuma plataforma encontrada."
      className={className}
    />
  )
}
