import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'

interface ExternalCtaProps {
  url: string
  children: ReactNode
  primary?: boolean
  icon?: ReactNode
}

export default function ExternalCta({ url, children, primary, icon }: ExternalCtaProps) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      <Button variant={primary ? 'primary' : 'outline'} fullWidth className="border-primary/60">
        {icon}
        {children}
        {icon ? null : <ExternalLink className="size-4" aria-hidden />}
      </Button>
    </a>
  )
}
