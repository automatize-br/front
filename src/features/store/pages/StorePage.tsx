import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { safeExternalUrl } from '../../../utils/urlSafety.ts'
import { Lock, Receipt } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import { storeApi } from '../../../services/storeApi.ts'
import { formatBRL } from '../../../utils/format.ts'
import type { IStoreProduct } from '../../../types/store.ts'
import { coverFor } from '../storeCovers.ts'

// ============================================================================
// Loja Vupia — espelha o mock: título + painéis por seção, 5 cards/linha, capa 4:5,
// preço com selo inline, botão "Comprar agora". Cada item tem seu checkout.
// ============================================================================

function ProductCard({ product, locked, owned }: { product: IStoreProduct; locked?: boolean; owned?: boolean }) {
  const cover = coverFor(product.code, product.coverUrl)
  const price = product.amountCents > 0 ? formatBRL(product.amountCents) : 'Valor no checkout'
  const period = product.billing === 'yearly' ? '/ano' : product.billing === 'monthly' ? '/mês' : ''

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="relative aspect-[4/5]">
        {cover ? (
          <img src={cover} alt={product.name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="absolute inset-0 bg-hover" />
        )}
        {owned ? (
          <span className="absolute right-3 top-3">
            <Badge variant="success">Liberado</Badge>
          </span>
        ) : locked ? (
          <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/50 text-white backdrop-blur">
            <Lock className="size-4" aria-hidden />
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs text-muted">{product.short ?? product.name}</p>

        {product.originalPriceCents ? (
          <p className="text-xs text-muted line-through">De {formatBRL(product.originalPriceCents)}</p>
        ) : null}

        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-primary">
            {price}
            {period}
          </span>
          {product.discountPercent ? <Badge variant="success">-{product.discountPercent}%</Badge> : null}
        </div>

        <div className="mt-auto pt-2">
          {owned ? (
            <Button fullWidth variant="success">
              Acessar material
            </Button>
          ) : product.checkoutUrl ? (
            <a href={safeExternalUrl(product.checkoutUrl)} target="_blank" rel="noopener noreferrer">
              <Button fullWidth>Comprar agora</Button>
            </a>
          ) : (
            <Button fullWidth disabled>
              Indisponível
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{children}</div>
    </Card>
  )
}

export default function StorePage() {
  const { data: products, isLoading, isError, refetch } = useQuery({
    queryKey: ['store-products'],
    queryFn: storeApi.getProducts,
  })
  const { data: purchases } = useQuery({ queryKey: ['store-purchases'], queryFn: storeApi.getPurchases })

  const connections = (products ?? []).filter((product) => product.kind === 'extra')
  const materials = (products ?? []).filter((product) => product.kind === 'material')
  const ownedMaterials = new Set(
    (purchases ?? [])
      .filter((purchase) => purchase.status === 'active' && purchase.resource?.startsWith('material:'))
      .map((purchase) => purchase.resource?.slice('material:'.length)),
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Loja Vupia</h1>
          <p className="mt-1 text-sm text-muted">Recursos e materiais para ampliar sua operação.</p>
        </div>
        <Link to="/minhas-compras">
          <Button variant="outline">
            <Receipt className="size-4" aria-hidden />
            Minhas compras
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((index) => (
            <Skeleton key={index} className="h-80" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Receipt}
          title="Não foi possível carregar a loja"
          description="Houve um erro ao buscar os produtos. Tente novamente."
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <>
          {connections.length > 0 && (
            <Section title="Conexões de WhatsApp">
              {connections.map((product) => (
                <ProductCard key={product.code} product={product} />
              ))}
            </Section>
          )}

          {materials.length > 0 && (
            <Section title="Materiais para sua operação" subtitle="Cada produto é comprado separadamente.">
              {materials.map((product) => (
                <ProductCard key={product.code} product={product} locked owned={ownedMaterials.has(product.code)} />
              ))}
            </Section>
          )}

          {connections.length === 0 && materials.length === 0 && (
            <EmptyState icon={Receipt} title="Loja vazia" description="Nenhum produto cadastrado ainda." />
          )}
        </>
      )}
    </div>
  )
}
