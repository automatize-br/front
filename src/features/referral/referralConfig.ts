export const REFERRAL_CONFIG = {
  referralVideoYoutubeId: 'HDmIzfGExiA',

  perfectPaySignupUrl: 'https://app.perfectpay.com.br/refer/REFPPU15CGKJ1E',
  perfectPayAffiliateUrl: 'https://app.perfectpay.com.br/afilie/PPPBFIBR',

  supportManagerName: 'Victor Paiva',
  supportPhone: '5524974058195',
  supportPhoneLabel: '+55 24 97405-8195',
  supportMessage: 'Olá, Victor! Preciso de ajuda com o cadastro ou a afiliação à Vupia na Perfect Pay.',

  exampleProductPriceCents: 25500,
  standardCommissionPercent: 40,
} as const

export function supportWhatsAppUrl(): string {
  return `https://wa.me/${REFERRAL_CONFIG.supportPhone}?text=${encodeURIComponent(REFERRAL_CONFIG.supportMessage)}`
}
