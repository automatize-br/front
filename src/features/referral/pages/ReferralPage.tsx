import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  Coins,
  ExternalLink,
  Gift,
  Link2,
  Megaphone,
  Minus,
  Play,
  Plus,
  Star,
  Trophy,
  UserRound,
  UsersRound,
} from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import { formatBRL } from '../../../utils/format.ts'
import { AMBASSADOR_MESSAGES, REFERRAL_CONFIG, ambassadorContactUrl } from '../referralConfig.ts'

// ============================================================================
// Indique e Ganhe — inspirado no mock: simulador de comissão + passos + CTAs.
// SEM backend/tracking (payouts fora da plataforma). Config em referralConfig.
// ============================================================================

type Tab = 'indique' | 'embaixadores'

// Painel padrão (Card + borda) — espelha o "Panel" do mock.
function Panel({ className = '', children }: { className?: string; children: ReactNode }) {
  return <Card className={`border border-line ${className}`}>{children}</Card>
}

function PendingNote() {
  return <p className="mt-2 text-[11px] text-muted">Link em configuração pela equipe — disponível em breve.</p>
}

function ExternalCta({ url, children, primary }: { url: string; children: ReactNode; primary?: boolean }) {
  if (!url) {
    return (
      <div>
        <Button variant="outline" fullWidth disabled>
          {children}
        </Button>
        <PendingNote />
      </div>
    )
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      <Button variant={primary ? 'primary' : 'outline'} fullWidth className="border-primary/60">
        {children}
        <ExternalLink className="size-4" aria-hidden />
      </Button>
    </a>
  )
}

function VideoCard() {
  const [playing, setPlaying] = useState(false)
  const hasVideo = Boolean(REFERRAL_CONFIG.referralVideoUrl)
  return (
    <Panel className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-line">
        {playing && hasVideo ? (
          <video
            src={REFERRAL_CONFIG.referralVideoUrl}
            poster={REFERRAL_CONFIG.referralVideoPoster}
            controls
            autoPlay
            className="h-full w-full object-cover"
          />
        ) : (
          <>
            <img
              src={REFERRAL_CONFIG.referralVideoPoster}
              alt="Capa do vídeo Como começar a indicar"
              width={1280}
              height={720}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            {hasVideo ? (
              <button
                type="button"
                aria-label="Reproduzir vídeo"
                onClick={() => setPlaying(true)}
                className="absolute inset-0 grid place-items-center bg-black/20 transition-colors hover:bg-black/30"
              >
                <span className="grid size-16 place-items-center rounded-full border border-white/40 bg-black/50 text-white backdrop-blur-sm">
                  <Play className="size-6 fill-current" aria-hidden />
                </span>
              </button>
            ) : (
              <span className="absolute bottom-3 left-3 rounded-full border border-primary/40 bg-surface/80 px-3 py-1 text-[11px] font-semibold text-primary backdrop-blur-sm">
                Vídeo explicativo em breve
              </span>
            )}
          </>
        )}
      </div>
      <p className="text-sm text-muted">Entenda como se cadastrar e começar a divulgar.</p>
    </Panel>
  )
}

function SimulatorCard() {
  const [sales, setSales] = useState(100)
  const perSaleCents = Math.round(
    (REFERRAL_CONFIG.exampleProductPriceCents * REFERRAL_CONFIG.standardCommissionPercent) / 100,
  )
  const totalCents = sales * perSaleCents
  const clamp = (value: number): number => Math.max(0, Math.min(1000, Math.round(value) || 0))

  return (
    <Panel className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold leading-snug text-ink sm:text-xl">Veja quanto você pode ganhar</h2>
        <span className="shrink-0 rounded-full border border-line px-3 py-1 text-[11px] font-semibold text-muted">
          Simulação
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl border border-line bg-canvas/60 p-3 sm:p-4">
          <p className="text-[11px] text-muted sm:text-xs">Preço do produto</p>
          <p className="mt-1.5 whitespace-nowrap text-sm font-bold tabular-nums text-ink sm:text-lg">
            {formatBRL(REFERRAL_CONFIG.exampleProductPriceCents)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-canvas/60 p-3 sm:p-4">
          <p className="text-[11px] text-muted sm:text-xs">Sua comissão</p>
          <p className="mt-1.5 text-sm font-bold tabular-nums text-ink sm:text-lg">
            {REFERRAL_CONFIG.standardCommissionPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 sm:p-4">
          <p className="text-[11px] text-primary/80 sm:text-xs">Por venda</p>
          <p className="mt-1.5 whitespace-nowrap text-sm font-bold tabular-nums text-primary sm:text-lg">
            {formatBRL(perSaleCents)}
          </p>
        </div>
      </div>

      <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <label htmlFor="sim-vendas" className="text-xs font-medium text-muted">
            Vendas no mês
          </label>
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="outline"
              className="size-10 shrink-0 px-0"
              aria-label="Diminuir"
              onClick={() => setSales(clamp(sales - 1))}
            >
              <Minus className="size-4" aria-hidden />
            </Button>
            <input
              id="sim-vendas"
              type="number"
              min={0}
              max={1000}
              step={1}
              value={sales}
              onChange={(event) => setSales(clamp(Number(event.target.value)))}
              className="h-10 w-20 rounded-lg border border-line bg-canvas/60 text-center text-base font-semibold tabular-nums text-ink outline-none focus:ring-2 focus:ring-primary"
            />
            <Button
              variant="outline"
              className="size-10 shrink-0 px-0"
              aria-label="Aumentar"
              onClick={() => setSales(clamp(sales + 1))}
            >
              <Plus className="size-4" aria-hidden />
            </Button>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            step={1}
            value={sales}
            aria-label="Vendas no mês"
            onChange={(event) => setSales(clamp(Number(event.target.value)))}
            className="mt-4 w-full accent-primary"
          />
        </div>
        <div className="min-w-0 sm:border-l sm:border-line sm:pl-5 sm:text-left">
          <p className="whitespace-nowrap text-2xl font-bold tabular-nums text-ink sm:text-3xl">{formatBRL(totalCents)}</p>
          <p className="mt-1 text-xs text-muted">
            em comissões com {sales} {sales === 1 ? 'venda' : 'vendas'}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-muted">
        Exemplo ilustrativo: {sales} × {formatBRL(perSaleCents)}. Não representa ganhos garantidos.
      </p>
    </Panel>
  )
}

function StepCard({
  number,
  icon,
  title,
  description,
  cta,
  helper,
}: {
  number: string
  icon: ReactNode
  title: string
  description: string
  cta: ReactNode
  helper: string
}) {
  return (
    <Panel className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">
          {number}
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-canvas/60 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug text-ink">{title}</h3>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        </div>
      </div>
      {cta}
      <p className="text-xs text-muted">{helper}</p>
    </Panel>
  )
}

function IndiqueTab({ onGoAmbassadors }: { onGoAmbassadors: () => void }) {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-2">
        <VideoCard />
        <SimulatorCard />
      </div>

      <div className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-2">
        <StepCard
          number="01"
          icon={<UserRound className="size-5" aria-hidden />}
          title="Crie sua conta na Perfect Pay"
          description="Cadastre-se para receber suas comissões."
          cta={<ExternalCta url={REFERRAL_CONFIG.perfectPaySignupUrl}>Criar conta na Perfect Pay</ExternalCta>}
          helper="Já tem conta? Continue para o passo 2."
        />
        <StepCard
          number="02"
          icon={<Link2 className="size-5" aria-hidden />}
          title="Afilie-se à Vupia"
          description={`Acesse o produto e solicite sua afiliação com ${REFERRAL_CONFIG.standardCommissionPercent}% de comissão.`}
          cta={
            <ExternalCta primary url={REFERRAL_CONFIG.perfectPayAffiliateUrl}>
              Afiliar-me à Vupia
            </ExternalCta>
          }
          helper="Após a afiliação, obtenha seu link de divulgação na Perfect Pay."
        />
      </div>

      <Panel className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <UsersRound className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug text-ink">Precisa de ajuda com a afiliação?</h3>
          <p className="mt-0.5 text-sm text-muted">
            Fale com <span className="font-semibold text-ink">Victor Paiva</span>, gerente da Perfect Pay, para ser
            ajudado no cadastro, na afiliação e no recebimento das comissões.
          </p>
        </div>
      </Panel>

      <Panel className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Star className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold leading-snug text-ink">Sua audiência pode ir além.</h3>
            <p className="mt-0.5 text-sm text-muted">Conheça o programa de embaixadores da Vupia.</p>
          </div>
        </div>
        <Button variant="outline" className="w-full shrink-0 border-primary/60 sm:w-auto" onClick={onGoAmbassadors}>
          Conhecer o programa
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </Panel>
    </div>
  )
}

const BENEFITS = [
  { icon: Coins, title: 'Comissões diferenciadas', description: 'Condições especiais conforme a parceria.' },
  { icon: Megaphone, title: 'Campanhas exclusivas', description: 'Participe de ações de divulgação com a Vupia.' },
  { icon: Trophy, title: 'Premiações', description: 'Reconhecimento conforme as regras de cada campanha.' },
] as const

function EmbaixadoresTab() {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <Panel className="grid items-center gap-6 overflow-hidden p-5 sm:p-8 lg:grid-cols-2">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary">
            <Star className="size-3.5" aria-hidden />
            Programa de embaixadores
          </span>
          <h2 className="mt-4 text-2xl font-bold leading-tight text-ink sm:text-3xl">
            Sua audiência merece
            <span className="block text-primary">uma parceria à altura.</span>
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
            Tem um canal no YouTube ou um perfil no Instagram com bom engajamento? Conheça o programa de embaixadores da
            Vupia.
          </p>
          <a
            href={ambassadorContactUrl(AMBASSADOR_MESSAGES.conhecer)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-block w-full sm:w-auto"
          >
            <Button className="w-full sm:w-auto">
              Falar com nossa equipe
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </a>
          <p className="mt-2 text-xs text-muted">Converse com a equipe para conhecer as condições.</p>
        </div>
        <img
          src={REFERRAL_CONFIG.ambassadorHeroImage}
          alt="Troféu de estrela da Vupia com ícones de Instagram e YouTube"
          width={1024}
          height={1024}
          loading="lazy"
          className="mx-auto w-full max-w-sm rounded-2xl object-contain lg:max-w-none"
        />
      </Panel>

      <div className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-3">
        {BENEFITS.map((benefit) => {
          const Icon = benefit.icon
          return (
            <Panel key={benefit.title} className="flex h-full items-start gap-4 p-5 sm:p-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-snug text-ink">{benefit.title}</h3>
                <p className="mt-1 text-sm text-muted">{benefit.description}</p>
              </div>
            </Panel>
          )
        })}
      </div>

      <div className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-2">
        <Panel className="flex h-full flex-col gap-4 p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <UsersRound className="size-5" aria-hidden />
            </span>
            <h3 className="text-base font-bold leading-snug text-ink">Para quem é o programa?</h3>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm text-muted">
            <li className="flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-primary" aria-hidden /> Criadores com audiência engajada
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-primary" aria-hidden /> Canais no YouTube e perfis no Instagram
            </li>
          </ul>
        </Panel>
        <Panel className="flex h-full flex-col gap-4 p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Megaphone className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold leading-snug text-ink">Vamos conhecer seu canal?</h3>
              <p className="mt-0.5 text-sm text-muted">Envie seus perfis e converse com a nossa equipe.</p>
            </div>
          </div>
          <a
            href={ambassadorContactUrl(AMBASSADOR_MESSAGES.apresentar)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto block w-full"
          >
            <Button variant="outline" fullWidth className="border-primary/60">
              Apresentar meu perfil
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </a>
        </Panel>
      </div>
    </div>
  )
}

export default function ReferralPage() {
  const [tab, setTab] = useState<Tab>('indique')

  return (
    <div className="pb-4">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink sm:text-[28px]">Indique e Ganhe</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            {tab === 'indique'
              ? `Compartilhe a Vupia e receba ${REFERRAL_CONFIG.standardCommissionPercent}% de comissão por venda.`
              : 'Conecte sua audiência à Vupia e conheça nossas condições de parceria.'}
          </p>
        </div>
        {tab === 'indique' ? (
          <span className="hidden items-center gap-2 rounded-full border border-primary/50 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary lg:inline-flex">
            <Gift className="size-4" aria-hidden />
            {REFERRAL_CONFIG.standardCommissionPercent}% de comissão
          </span>
        ) : null}
      </header>

      <div role="tablist" aria-label="Programas de parceria" className="mb-6 flex gap-1 border-b border-line">
        {(
          [
            ['indique', 'Indique e ganhe', Gift],
            ['embaixadores', 'Embaixadores', Star],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors ${
              tab === id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {tab === 'indique' ? <IndiqueTab onGoAmbassadors={() => setTab('embaixadores')} /> : <EmbaixadoresTab />}
    </div>
  )
}
