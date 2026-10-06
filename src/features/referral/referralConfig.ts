import ambassadorHero from '../../assets/ambassador-hero.jpg'
import videoCover from '../../assets/referral-video-cover.jpg'

// ============================================================================
// Configuração central do módulo "Indique e Ganhe".
// URLs reais devem ser informadas pela equipe; enquanto uma URL não estiver
// disponível, o botão correspondente fica desabilitado com aviso de configuração
// pendente — nunca usar links fictícios.
// ============================================================================

export const REFERRAL_CONFIG = {
  // Vídeo explicativo (ainda não configurado — a capa já está pronta).
  referralVideoUrl: '',
  referralVideoPoster: videoCover,

  // Links reais da Perfect Pay (pendentes de configuração).
  perfectPaySignupUrl: '',
  perfectPayAffiliateUrl: '',

  // Atendimento do programa de embaixadores (WhatsApp do suporte).
  ambassadorContactPhone: '5511900000000', // provisório — definir o oficial

  // Arte do hero de embaixadores.
  ambassadorHeroImage: ambassadorHero,

  // Base do simulador de comissão.
  exampleProductPriceCents: 19700, // R$ 197,00
  standardCommissionPercent: 30,
} as const

export const AMBASSADOR_MESSAGES = {
  conhecer: 'Olá! Quero conhecer o programa de embaixadores da Vupia.',
  apresentar: 'Olá! Quero participar do programa de embaixadores da Vupia. Estes são os links dos meus perfis:',
} as const

export function ambassadorContactUrl(message: string): string {
  return `https://wa.me/${REFERRAL_CONFIG.ambassadorContactPhone}?text=${encodeURIComponent(message)}`
}
