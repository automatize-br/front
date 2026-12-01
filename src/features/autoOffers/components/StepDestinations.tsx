import { AtSign, CircleDot } from 'lucide-react'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import TemplateRotationField from '../../templates/components/TemplateRotationField.tsx'
import SendFormatField from '../../messages/components/SendFormatField.tsx'
import type { IMessageTemplate, SendFormat } from '../../../types/message.ts'
import type { IGroupView, IWhatsappAccountView } from '../../../types/whatsapp.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { TemplateRotation } from '../../../types/autoOffer.ts'
import { automationSummary } from '../helpers.ts'
import GroupPicker from './GroupPicker.tsx'

// ============================================================================
// StepDestinations — etapa 3: conta, template, grupos e resumo da automação.
// ============================================================================

interface StepDestinationsProps {
  accounts: IWhatsappAccountView[]
  accountId: string
  onAccountId: (value: string) => void
  templates: IMessageTemplate[]
  templateIds: string[]
  onTemplateIds: (ids: string[]) => void
  templateRotation: TemplateRotation
  onTemplateRotation: (rotation: TemplateRotation) => void
  sendFormat: SendFormat
  onSendFormat: (value: SendFormat) => void
  groups: IGroupView[]
  groupIds: string[]
  onGroupIds: (ids: string[]) => void
  mentionAll: boolean
  onMentionAll: (value: boolean) => void
  postToGroupStatus: boolean
  onPostToGroupStatus: (value: boolean) => void
  sendingLimit: number | null
  name: string
  marketplaces: Marketplace[]
  categoriesCount: number
  scheduleText: string
  dailyPerGroup: number | null
}

export default function StepDestinations({
  accounts,
  accountId,
  onAccountId,
  templates,
  templateIds,
  onTemplateIds,
  templateRotation,
  onTemplateRotation,
  sendFormat,
  onSendFormat,
  groups,
  groupIds,
  onGroupIds,
  mentionAll,
  onMentionAll,
  postToGroupStatus,
  onPostToGroupStatus,
  sendingLimit,
  name,
  marketplaces,
  categoriesCount,
  scheduleText,
  dailyPerGroup,
}: StepDestinationsProps) {
  const overLimit = sendingLimit !== null && groupIds.length > sendingLimit
  const [summaryLine1, summaryLine2] = automationSummary({
    name,
    marketplaces,
    categoriesCount,
    scheduleText,
    dailyPerGroup,
    groupsCount: groupIds.length,
  })

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-ink">Escolha os destinos</h2>
        <p className="text-sm text-muted">Selecione a conta e os grupos que receberão as ofertas.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Conta de envio"
          value={accountId}
          onChange={onAccountId}
          options={
            accounts.length === 0
              ? [{ value: '', label: 'Nenhuma conta conectada' }]
              : accounts.map((account) => ({
                  value: account.whatsappAccountId,
                  label: `${account.displayName || account.instanceName} · WhatsApp conectado`,
                  icon: <span className="size-2 rounded-full bg-success" />,
                }))
          }
        />
      </div>

      <TemplateRotationField
        templates={templates}
        selected={templateIds}
        onSelectedChange={onTemplateIds}
        rotation={templateRotation}
        onRotationChange={onTemplateRotation}
        label="Templates da mensagem (opcional)"
        placeholder="Padrão da Vupia"
      />

      <SendFormatField value={sendFormat} onChange={onSendFormat} />

      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink">Grupos de destino</span>
          <span className={`text-xs ${overLimit ? 'text-warning' : 'text-muted'}`}>
            {sendingLimit !== null ? `${groupIds.length}/${sendingLimit} selecionados` : `${groupIds.length} selecionado(s)`}
          </span>
        </div>
        <div className="mt-2">
          {groups.length === 0 ? (
            <p className="text-sm text-muted">Nenhum grupo nesta conta. Sincronize em "Meus grupos".</p>
          ) : (
            <GroupPicker groups={groups} selected={groupIds} onChange={onGroupIds} />
          )}
        </div>
        <p className="mt-1 text-xs text-muted">Os grupos escolhidos aqui recebem as ofertas mesmo sem "Enviar Ofertas" ativo.</p>

        <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <AtSign className="size-4 text-primary" aria-hidden />
              <span className="text-sm font-medium text-ink">Mencionar todos</span>
            </div>
            <p className="mt-0.5 text-xs text-muted">Marca todos os membros do grupo na mensagem</p>
          </div>
          <Toggle checked={mentionAll} onChange={onMentionAll} label="Mencionar todos os membros" />
        </div>

        <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <CircleDot className="size-4 text-primary" aria-hidden />
              <span className="text-sm font-medium text-ink">Postar também no status do grupo</span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              A oferta também aparece no status, só para os membros de cada grupo (até 10 por grupo por dia).
            </p>
          </div>
          <Toggle
            checked={postToGroupStatus}
            onChange={onPostToGroupStatus}
            label="Postar também no status do grupo"
          />
        </div>
      </div>

      <div className="border-t border-line pt-4">
        <h3 className="text-sm font-semibold text-ink">Resumo da automação</h3>
        <p className="mt-1 text-xs text-muted">{summaryLine1}</p>
        <p className="text-xs text-muted">{summaryLine2}</p>
      </div>
    </div>
  )
}
