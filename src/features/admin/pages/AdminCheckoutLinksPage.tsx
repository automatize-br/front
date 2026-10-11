import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Table, { tableCellClass, tableHeadClass, tableRowClass } from '../../../components/ui/Table.tsx'
import { checkoutLinkApi, type ICheckoutLink } from '../../../services/checkoutLinkApi.ts'
import { toApiError } from '../../../services/apiClient.ts'

export default function AdminCheckoutLinksPage() {
  const qc = useQueryClient()
  const { data: links, isLoading } = useQuery({ queryKey: ['checkout-links'], queryFn: checkoutLinkApi.list })
  const [form, setForm] = useState({ productCode: '', planCode: '', planId: '', checkoutUrl: '' })

  const create = useMutation({
    mutationFn: () =>
      checkoutLinkApi.create({
        productCode: form.productCode,
        planCode: form.planCode || null,
        planId: form.planId,
        checkoutUrl: form.checkoutUrl || null,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['checkout-links'] })
      toast.success('Link criado')
      setForm({ productCode: '', planCode: '', planId: '', checkoutUrl: '' })
    },
    onError: (e) => toast.error(toApiError(e).message),
  })

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Checkout Links (multi-vendedor)</h1>
      <Card className="flex flex-wrap gap-2 p-4">
        <InputField placeholder="productCode (PPU_...)" value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} />
        <InputField placeholder="planCode (opcional)" value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value })} />
        <InputField placeholder="planId (uuid assinatura)" value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })} />
        <InputField placeholder="checkoutUrl" value={form.checkoutUrl} onChange={(e) => setForm({ ...form, checkoutUrl: e.target.value })} />
        <Button onClick={() => create.mutate()} loading={create.isPending}>
          <Plus className="size-4" /> Criar
        </Button>
      </Card>
      <Card className="p-4">
        {isLoading ? (
          <p>Carregando...</p>
        ) : (
          <Table>
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-3 py-2">Composite</th>
                <th className="px-3 py-2">Plano</th>
                <th className="px-3 py-2">Ativo</th>
              </tr>
            </thead>
            <tbody>
              {links?.map((l: ICheckoutLink) => (
                <tr key={l.checkoutLinkId} className={tableRowClass}>
                  <td className={tableCellClass}>{l.compositeCode}</td>
                  <td className={tableCellClass}>{l.planId}</td>
                  <td className={tableCellClass}>{l.active ? 'Sim' : 'Não'}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}
