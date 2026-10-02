import { useState } from 'react'
import { Gift, Percent, Trophy, Users } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import Tabs from '../../../components/ui/Tabs.tsx'
import { formatBRL } from '../../../utils/format.ts'

// ============================================================================
// Indique e Ganhe (estático) — simulador de comissão + passos + CTAs WhatsApp.
// SEM backend/tracking (payouts fora da plataforma). Config central abaixo.
// ============================================================================

const REFERRAL_CONFIG = {
  productPriceCents: 19700, // R$ 197,00
  commissionPercent: 30, // 30%
  ambassadorWhatsapp: '5511900000000', // provisório — definir o oficial
} as const

const SALES_RANGE = [1, 2, 5, 10, 20, 50]

function whatsappUrl(message: string): string {
  return `https://wa.me/${REFERRAL_CONFIG.ambassadorWhatsapp}?text=${encodeURIComponent(message)}`
}

export default function ReferralPage() {
  const [tab, setTab] = useState('indique')
  const [sales, setSales] = useState(10)

  const commissionCents = Math.round((REFERRAL_CONFIG.productPriceCents * REFERRAL_CONFIG.commissionPercent) / 100)
  const totalCents = commissionCents * sales

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <Gift className="size-6 text-primary" aria-hidden />
          Indique e Ganhe
        </h1>
        <p className="mt-1 text-sm text-muted">
          {tab === 'indique'
            ? `Compartilhe a Vupia e receba ${REFERRAL_CONFIG.commissionPercent}% de comissão por venda.`
            : 'Programa de embaixadores: parceria e atendimento dedicado.'}
        </p>
      </div>

      <Tabs
        tabs={[
          { id: 'indique', label: 'Indique e ganhe' },
          { id: 'embaixadores', label: 'Embaixadores' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'indique' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Percent className="size-5 text-primary" aria-hidden />
              <h2 className="text-sm font-bold text-ink">Simulador de comissão</h2>
            </div>
            <p className="mt-1 text-xs text-muted">
              Comissão de {REFERRAL_CONFIG.commissionPercent}% sobre {formatBRL(REFERRAL_CONFIG.productPriceCents)} ={' '}
              <strong>{formatBRL(commissionCents)}</strong> por venda.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <input
                type="range"
                min={SALES_RANGE[0]}
                max={SALES_RANGE[SALES_RANGE.length - 1]}
                value={sales}
                onChange={(event) => setSales(Number(event.target.value))}
                className="h-2 flex-1 cursor-pointer accent-[var(--color-primary)]"
                aria-label="Quantidade de vendas"
              />
              <Badge variant="info">{sales} vendas</Badge>
            </div>

            <div className="mt-4 rounded-lg bg-info p-4">
              <p className="text-xs text-muted">Sua comissão</p>
              <p className="text-2xl font-bold text-primary">{formatBRL(totalCents)}</p>
              <p className="mt-0.5 text-xs text-muted">
                em comissões com {sales} {sales === 1 ? 'venda' : 'vendas'}
              </p>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <span className="flex size-10 items-center justify-center rounded-lg bg-info text-primary">
                <Users className="size-5" aria-hidden />
              </span>
              <h3 className="mt-3 text-sm font-bold text-ink">1. Crie sua conta na Perfect Pay</h3>
              <p className="mt-1 text-xs text-muted">Cadastre-se para receber suas comissões.</p>
            </Card>
            <Card className="p-5">
              <span className="flex size-10 items-center justify-center rounded-lg bg-info text-primary">
                <Percent className="size-5" aria-hidden />
              </span>
              <h3 className="mt-3 text-sm font-bold text-ink">2. Solicite a afiliação</h3>
              <p className="mt-1 text-xs text-muted">
                Acesse o produto e solicite sua afiliação com {REFERRAL_CONFIG.commissionPercent}% de comissão.
              </p>
            </Card>
          </div>

          <a
            href={whatsappUrl('Olá! Quero conhecer o programa de indicação da Vupia.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block"
          >
            <Button variant="outline">Falar com o suporte</Button>
          </a>

          <p className="text-xs text-muted">
            O cadastro e o <strong>pagamento das comissões são feitos pela Perfect Pay</strong> (plataforma de
            afiliados). A Vupia não processa esses pagamentos. Regras e prazos seguem a Perfect Pay.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="flex items-start gap-4 p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-info text-primary">
              <Trophy className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Programa de Embaixadores</h2>
              <p className="mt-1 text-sm text-muted">
                Para criadores de conteúdo e parceiros estratégicos: condições especiais, suporte dedicado e
                materiais exclusivos.
              </p>
            </div>
          </Card>
          <a
            href={whatsappUrl('Olá! Quero participar do programa de embaixadores da Vupia.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block"
          >
            <Button>Quero ser embaixador</Button>
          </a>
        </div>
      )}
    </div>
  )
}
