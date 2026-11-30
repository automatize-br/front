import { useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Info, Search, Store } from 'lucide-react'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { PLATFORM_LOGOS } from '../../settings/platformLogos.ts'
import { OFFER_CRITERIA_LABELS } from '../../../types/autoOffer.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { CategoryTreeNode } from '../../../types/marketplace.ts'
import type { OfferCriterion } from '../../../types/autoOffer.ts'
import {
  categoryLabel,
  childrenOf,
  isTileChecked,
  labelForMarketplace,
  normalizeSearch,
  toggleSubcategory,
  toggleTile,
} from '../helpers.ts'
import { categoryIcon } from './categoryIcons.ts'
import CheckIndicator from './CheckIndicator.tsx'
import ChipGroup from './ChipGroup.tsx'

// ============================================================================
// StepOffers — etapa 1: nome, plataformas, categorias e critérios da busca.
// A prévia (children) fica no final do bloco.
// ============================================================================

interface StepOffersProps {
  name: string
  onName: (value: string) => void
  marketplaces: readonly Marketplace[]
  selectedMarketplaces: readonly Marketplace[]
  onToggleMarketplace: (marketplace: Marketplace) => void
  categoryOptions: readonly string[]
  selectedCategories: readonly string[]
  onCategoriesChange: (ids: string[]) => void
  /** Teto de categorias por automação (vem de capabilities). */
  maxCategories?: number
  tree: readonly CategoryTreeNode[]
  offersPerCategory: number
  onOffersPerCategory: (value: number) => void
  /** true = cada rodada usa um único nicho, em rodízio entre os selecionados. */
  oneCategoryPerCycle: boolean
  onOneCategoryPerCycle: (value: boolean) => void
  criterion: OfferCriterion
  onCriterion: (value: OfferCriterion) => void
  children?: ReactNode
}

export default function StepOffers({
  name,
  onName,
  marketplaces,
  selectedMarketplaces,
  onToggleMarketplace,
  categoryOptions,
  selectedCategories,
  onCategoriesChange,
  maxCategories = 30,
  tree,
  offersPerCategory,
  onOffersPerCategory,
  oneCategoryPerCycle,
  onOneCategoryPerCycle,
  criterion,
  onCriterion,
  children,
}: StepOffersProps) {
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)

  const term = normalizeSearch(search)
  const filteredCategories = categoryOptions.filter((id) => normalizeSearch(categoryLabel(id)).includes(term))
  const visibleCategories = search ? filteredCategories : expanded ? categoryOptions : categoryOptions.slice(0, 12)
  const totalOffers = selectedCategories.length * offersPerCategory
  const labelById = new Map(tree.map((node) => [node.id, node.label]))
  const refinementTiles = categoryOptions.filter(
    (id) => isTileChecked(selectedCategories, id, tree) && childrenOf(tree, id).length > 0,
  )

  return (
    <div className="space-y-5">
      <InputField label="Nome da automação" value={name} onChange={(event) => onName(event.target.value)} />

      <section>
        <h3 className="text-sm font-semibold text-ink">Plataformas</h3>
        <p className="text-xs text-muted">Selecione onde buscar ofertas. Nenhuma marcada = todas as afiliadas.</p>
        {marketplaces.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhuma plataforma afiliada — conecte em Plataformas.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {marketplaces.map((marketplace) => {
              const active = selectedMarketplaces.includes(marketplace)
              const logo = PLATFORM_LOGOS[marketplace]
              return (
                <button
                  key={marketplace}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  data-testid={`platform:${marketplace}`}
                  onClick={() => onToggleMarketplace(marketplace)}
                  className={`relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors sm:flex-row sm:items-center sm:gap-3 ${
                    active ? 'border-primary bg-primary/10' : 'border-line-strong bg-surface hover:border-primary/50'
                  }`}
                >
                  {logo ? (
                    <img src={logo} alt="" aria-hidden className="size-9 shrink-0 rounded-lg object-contain" />
                  ) : (
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-canvas">
                      <Store className="size-5 text-muted" aria-hidden />
                    </span>
                  )}
                  <span className="w-full min-w-0 truncate text-sm font-medium text-ink sm:w-auto sm:flex-1">
                    {labelForMarketplace(marketplace)}
                  </span>
                  <span className="absolute right-3 top-3 sm:static sm:ml-auto">
                    <CheckIndicator checked={active} />
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <h3 className="text-sm font-semibold text-ink">Categorias</h3>
        <p className="text-xs text-muted">Selecione as categorias de ofertas.</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <InputField
              aria-label="Buscar categoria"
              placeholder="Buscar categoria…"
              icon={<Search className="size-4" aria-hidden />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <span
            className={`shrink-0 text-xs ${
              selectedCategories.length >= maxCategories ? 'font-medium text-warning' : 'text-muted'
            }`}
          >
            {selectedCategories.length} de {maxCategories}
          </span>
        </div>
        {visibleCategories.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhuma categoria encontrada.</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {visibleCategories.map((id) => {
              const active = isTileChecked(selectedCategories, id, tree)
              const Icon = categoryIcon(id)
              return (
                <button
                  key={id}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  data-testid={`category:${id}`}
                  onClick={() => onCategoriesChange(toggleTile(selectedCategories, id, tree))}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2.5 text-left transition-colors sm:gap-2.5 sm:px-3 ${
                    active ? 'border-primary bg-primary/10' : 'border-line-strong bg-surface hover:border-primary/50'
                  }`}
                >
                  <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-ink sm:text-sm">{categoryLabel(id)}</span>
                  <span className="ml-auto">
                    <CheckIndicator checked={active} />
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {selectedCategories.length >= maxCategories ? (
          <p className="mt-3 text-xs text-warning">
            Limite de {maxCategories} categorias atingido. Desmarque uma para escolher outra.
          </p>
        ) : null}
        {!search && categoryOptions.length > 12 ? (
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            className="mt-3 flex items-center gap-1 text-sm font-medium text-primary"
          >
            {expanded ? (
              'Ver menos'
            ) : (
              <>
                Ver todas as categorias
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </button>
        ) : null}
      </section>

      {refinementTiles.length > 0 ? (
        <section className="rounded-xl border border-line bg-canvas p-4">
          <h3 className="text-sm font-semibold text-ink">Subcategorias (opcional)</h3>
          <p className="mt-0.5 text-xs text-muted">
            Refine uma categoria marcada; ao escolher subcategorias, a categoria inteira deixa de ser buscada.
          </p>
          <div className="mt-3 space-y-3">
            {refinementTiles.map((parentId) => (
              <div key={parentId}>
                <p className="mb-1.5 text-xs font-medium text-ink">
                  {labelById.get(parentId) ?? categoryLabel(parentId)}
                </p>
                <ChipGroup
                  options={childrenOf(tree, parentId).map((node) => node.id)}
                  selected={selectedCategories}
                  onToggle={(subId) => onCategoriesChange(toggleSubcategory(selectedCategories, subId, tree))}
                  getLabel={(id) => labelById.get(id) ?? categoryLabel(id)}
                  size="small"
                  testId={`subcategory:${parentId}`}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Ofertas por categoria"
          value={String(offersPerCategory)}
          onChange={(value) => onOffersPerCategory(Number(value))}
          options={[
            { value: '2', label: '2 ofertas' },
            { value: '3', label: '3 ofertas' },
          ]}
        />
        <Select
          label="Priorizar"
          value={criterion}
          onChange={(value) => onCriterion(value as OfferCriterion)}
          options={Object.entries(OFFER_CRITERIA_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </div>

      <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas p-4">
        <div>
          <p className="text-sm font-medium text-ink">1 nicho por rodada</p>
          <p className="text-xs text-muted">
            Cada rodada envia até {offersPerCategory} ofertas de um único nicho, em rodízio entre os selecionados.
          </p>
        </div>
        <Toggle
          checked={oneCategoryPerCycle}
          onChange={onOneCategoryPerCycle}
          label="1 nicho por rodada"
        />
      </div>

      {selectedCategories.length > 0 ? (
        <div className="flex items-center gap-2 text-xs text-muted">
          <Info className="size-4 shrink-0" aria-hidden />
          {oneCategoryPerCycle
            ? `A cada rodada: até ${offersPerCategory} ofertas de 1 nicho, em rodízio entre ${selectedCategories.length} nicho(s).`
            : `Serão buscadas até ${totalOffers} ofertas por rodada nas categorias selecionadas.`}
        </div>
      ) : null}

      {children}
    </div>
  )
}
