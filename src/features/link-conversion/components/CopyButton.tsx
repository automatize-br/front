import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Copy } from 'lucide-react'

export default function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success('Link copiado!')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Não foi possível copiar o link.')
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-primary"
      aria-label="Copiar link"
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
    </button>
  )
}
