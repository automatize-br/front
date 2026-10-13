import Panel from './Panel.tsx'
import { REFERRAL_CONFIG } from '../referralConfig.ts'

export default function VideoCard() {
  return (
    <Panel className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-line">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${REFERRAL_CONFIG.referralVideoYoutubeId}?rel=0`}
          title="Como se afiliar na Vupia"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
      <p className="text-sm text-muted">Entenda como se cadastrar e começar a divulgar.</p>
    </Panel>
  )
}
