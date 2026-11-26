export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type WatermarkSize = 'small' | 'medium' | 'large'
export type WatermarkMode = 'text' | 'logo'
export type WatermarkOrigin = 'manual' | 'scheduled' | 'autoOffers' | 'copier'

export interface IWatermarkSettings {
  enabled: boolean
  mode: WatermarkMode
  text: string
  position: WatermarkPosition
  size: WatermarkSize
  opacity: number
  contrastBackground: boolean
  applyTo: {
    manual: boolean
    scheduled: boolean
    autoOffers: boolean
    copier: boolean
  }
  hasLogo: boolean
  logoUpdatedAt: string | null
}

export type IWatermarkSettingsInput = Omit<IWatermarkSettings, 'hasLogo' | 'logoUpdatedAt'>

export const WATERMARK_DEFAULTS: IWatermarkSettings = {
  enabled: false,
  mode: 'text',
  text: '',
  position: 'top-left',
  size: 'small',
  opacity: 80,
  contrastBackground: true,
  applyTo: { manual: true, scheduled: true, autoOffers: true, copier: true },
  hasLogo: false,
  logoUpdatedAt: null,
}

export const WATERMARK_MARGIN_RATIO = 0.03

export const WATERMARK_TEXT_SIZE_RATIOS: Record<WatermarkSize, number> = {
  small: 0.045,
  medium: 0.06,
  large: 0.08,
}

export const WATERMARK_LOGO_SIZE_RATIOS: Record<WatermarkSize, number> = {
  small: 0.18,
  medium: 0.26,
  large: 0.34,
}

export const WATERMARK_CONTRAST_OPACITY = 0.45
export const WATERMARK_TEXT_PADDING_RATIO = 0.35
export const WATERMARK_LOGO_PADDING_RATIO = 0.06
