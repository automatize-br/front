export type VideoPlatform = 'instagram' | 'tiktok' | 'facebook' | 'pinterest' | 'youtube' | 'shopee'

export const VIDEO_PLATFORM_LABELS: Record<VideoPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  pinterest: 'Pinterest',
  youtube: 'YouTube Shorts',
  shopee: 'Shopee Vídeo',
}

export interface IVideoResolveResult {
  platform: VideoPlatform
  title: string | null
  thumbnail: string | null
  durationSec: number | null
  ext: 'mp4'
  sourceUrl: string
  downloadToken: string
}
