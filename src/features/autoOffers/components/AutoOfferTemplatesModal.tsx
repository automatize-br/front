import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Button from '../../../components/ui/Button.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import TemplateRotationField from '../../templates/components/TemplateRotationField.tsx'
import SendFormatField from '../../messages/components/SendFormatField.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { templateApi } from '../../../services/messageApi.ts'
import type { IAutoOffer, TemplateRotation } from '../../../types/autoOffer.ts'
import type { SendFormat } from '../../../types/message.ts'

interface AutoOfferTemplatesModalProps {
  autoOffer: IAutoOffer
  open: boolean
  onClose: () => void
}

export default function AutoOfferTemplatesModal({ autoOffer, open, onClose }: AutoOfferTemplatesModalProps) {
  const queryClient = useQueryClient()
  const [templateIds, setTemplateIds] = useState<string[]>((autoOffer.templateIds ?? []).slice(0, 10))
  const [rotation, setRotation] = useState<TemplateRotation>(autoOffer.templateRotation ?? 'sequence')
  const [sendFormat, setSendFormat] = useState<SendFormat>(autoOffer.sendFormat ?? 'link_preview')
  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })

  const save = useMutation({
    mutationFn: () =>
      autoOfferApi.update(autoOffer.autoOfferId, {
        templateIds,
        templateRotation: rotation,
        sendFormat,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['auto-offers'] })
      toast.success('Mensagem atualizada.')
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <Modal
      open={open}
      title="Mensagem"
      description={autoOffer.name}
      onClose={onClose}
      className="max-w-xl overflow-visible!"
    >
      <div className="space-y-5">
        <TemplateRotationField
          templates={templates ?? []}
          selected={templateIds}
          onSelectedChange={setTemplateIds}
          rotation={rotation}
          onRotationChange={setRotation}
          label="Escolha os templates"
          placeholder="Padrão da Vupia"
        />

        <SendFormatField value={sendFormat} onChange={setSendFormat} />

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" className="h-11 sm:h-10" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="h-11 sm:h-10"
            loading={save.isPending}
            disabled={save.isPending}
            onClick={() => save.mutate()}
          >
            Salvar
          </Button>
        </div>
      </div>
    </Modal>
  )
}
