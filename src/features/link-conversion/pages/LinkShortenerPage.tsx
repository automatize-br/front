import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Link2 } from 'lucide-react'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import CopyButton from '../components/CopyButton.tsx'
import { linkConversionApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'

export default function LinkShortenerPage() {
  const [url, setUrl] = useState('')
  const [result, setResult] = useState<{ shortUrl: string; marketplace: Marketplace } | null>(null)

  const shorten = useMutation({
    mutationFn: () => linkConversionApi.shorten(url),
    onSuccess: (data) => {
      setResult(data)
      toast.success('Link encurtado!')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!url.trim()) {
      toast.error('Cole o link do produto primeiro')
      return
    }
    shorten.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Encurtar links</h1>
        <p className="mt-1 text-sm text-muted">
          Cole o link de um produto e receba um link curto com a sua afiliação, pronto para compartilhar.
        </p>
      </div>

      <Card className="p-4">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <InputField
              aria-label="Link do produto"
              placeholder="https://..."
              icon={<Link2 className="size-4" aria-hidden />}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <Button type="submit" loading={shorten.isPending} className="shrink-0">
            Encurtar
          </Button>
        </form>
        <p className="mt-3 text-xs text-muted">Disponível para links da Shopee e do AliExpress.</p>
      </Card>

      {result ? (
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{MARKETPLACE_LABELS[result.marketplace]}</Badge>
            <span className="min-w-0 flex-1 truncate font-semibold text-primary">{result.shortUrl}</span>
            <CopyButton value={result.shortUrl} />
          </div>
        </Card>
      ) : null}
    </div>
  )
}
