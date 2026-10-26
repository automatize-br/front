import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Copy, Plus, Scissors } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import EmptyState from '../../../components/ui/EmptyState.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Badge from '../../../components/ui/Badge.tsx'
import { shortLinkApi, type IShortLinkView } from '../../../services/shortLinkApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

export default function ShortLinksPage() {
  const queryClient = useQueryClient()
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')

  const { data: links, isLoading } = useQuery({ queryKey: ['shortlinks'], queryFn: shortLinkApi.list })

  const create = useMutation({
    mutationFn: () => shortLinkApi.create({ targetUrl: url.trim(), label: label.trim() || null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shortlinks'] })
      setUrl('')
      setLabel('')
      toast.success('Link curto criado.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Link copiado.')
    } catch {
      toast.error('Não foi possível copiar.')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Links curtos</h1>
        <p className="mt-1 text-sm text-muted">
          Crie links curtos da Vupia (<code>app.vupia.com.br/s/…</code>) para qualquer destino. Os cliques são contabilizados.
        </p>
      </div>

      <Card className="space-y-3 p-4">
        <InputField
          label="URL de destino"
          placeholder="https://loja.com/produto/..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <InputField
          label="Nome de referência (opcional)"
          placeholder="Ex: Oferta Black Friday"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <div className="flex justify-end">
          <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!url.trim()}>
            <Plus className="size-4" /> Encurtar
          </Button>
        </div>
      </Card>

      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : !links || links.length === 0 ? (
          <EmptyState icon={Scissors} title="Nenhum link curto" description="Crie o primeiro link acima." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <th className="px-3 py-2 font-semibold">Link curto</th>
                  <th className="px-3 py-2 font-semibold">Destino</th>
                  <th className="px-3 py-2 font-semibold">Tipo</th>
                  <th className="px-3 py-2 font-semibold">Cliques</th>
                  <th className="px-3 py-2 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {(links as IShortLinkView[]).map((link) => (
                  <tr key={link.shortLinkId} className="border-b border-line/60 last:border-0 hover:bg-hover/40">
                    <td className="whitespace-nowrap px-3 py-2">
                      <div className="flex flex-col">
                        <code className="truncate font-mono text-xs text-ink" title={link.shortUrl}>{link.shortUrl}</code>
                        {link.label && <span className="text-[11px] text-muted">{link.label}</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="block max-w-xs truncate text-xs text-muted xl:max-w-sm" title={link.targetUrl}>{link.targetUrl}</span>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={link.kind === 'product' || link.kind === 'affiliate' ? 'success' : 'neutral'}>
                        {link.kind}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-muted">
                      <span title="cliques / únicos">{link.clicks} / {link.uniqueClicks}</span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        title="Copiar link curto"
                        onClick={() => copy(link.shortUrl)}
                        className="rounded-lg p-2 text-primary hover:bg-info"
                      >
                        <Copy className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
