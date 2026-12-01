import type { ReactNode } from 'react'
import Card from '../../../components/ui/Card.tsx'

export default function Panel({ className = '', children }: { className?: string; children: ReactNode }) {
  return <Card className={`border border-line ${className}`}>{children}</Card>
}
