import { Link2, MessageCircle, UserRound, UsersRound } from 'lucide-react'
import ExternalCta from '../components/ExternalCta.tsx'
import SimulatorCard from '../components/SimulatorCard.tsx'
import StepCard from '../components/StepCard.tsx'
import VideoCard from '../components/VideoCard.tsx'
import { REFERRAL_CONFIG, supportWhatsAppUrl } from '../referralConfig.ts'

export default function ReferralPage() {
  return (
    <div className="pb-4">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink sm:text-[28px]">Indique e ganhe</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          Compartilhe a Vupia e receba {REFERRAL_CONFIG.standardCommissionPercent}% de comissão por venda.
        </p>
      </header>

      <div className="flex flex-col gap-5 sm:gap-6">
        <div className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-2">
          <VideoCard />
          <SimulatorCard />
        </div>

        <div className="grid gap-5 sm:gap-6 lg:grid-cols-3 lg:gap-y-4">
          <StepCard
            number="01"
            icon={<UserRound className="size-5" aria-hidden />}
            title="Crie sua conta na Perfect Pay"
            description="Cadastre-se para receber suas comissões."
            cta={<ExternalCta primary url={REFERRAL_CONFIG.perfectPaySignupUrl}>Criar conta na Perfect Pay</ExternalCta>}
            helper="Já tem conta? Continue para o passo 2."
          />
          <StepCard
            number="02"
            icon={<Link2 className="size-5" aria-hidden />}
            title="Afilie-se à Vupia"
            description={`Afiliação com ${REFERRAL_CONFIG.standardCommissionPercent}% de comissão.`}
            cta={
              <ExternalCta primary url={REFERRAL_CONFIG.perfectPayAffiliateUrl}>
                Afiliar-me à Vupia
              </ExternalCta>
            }
            helper="Após a afiliação, obtenha seu link de divulgação na Perfect Pay."
          />
          <StepCard
            number="03"
            icon={<UsersRound className="size-5" aria-hidden />}
            title="Precisa de ajuda com a afiliação?"
            description={
              <>
                Fale com <span className="font-semibold text-ink">{REFERRAL_CONFIG.supportManagerName}</span>, gerente da
                Perfect Pay.
              </>
            }
            cta={
              <ExternalCta icon={<MessageCircle className="size-4" aria-hidden />} url={supportWhatsAppUrl()}>
                Falar com {REFERRAL_CONFIG.supportManagerName} no WhatsApp
              </ExternalCta>
            }
            helper={`WhatsApp: ${REFERRAL_CONFIG.supportPhoneLabel}`}
          />
        </div>
      </div>
    </div>
  )
}
