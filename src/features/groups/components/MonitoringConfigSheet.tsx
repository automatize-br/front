import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Store } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Select from '../../../components/ui/Select.tsx'
import Sheet from '../../../components/ui/Sheet.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import MarketplaceLogo from '../../products/components/MarketplaceLogo.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { templateApi } from '../../../services/messageApi.ts'
import { groupApi } from '../../../services/whatsappApi.ts'
import { AWIN_MARKETPLACES, MARKETPLACE_LABELS } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type { IGroupMonitoringConfigInput, IGroupView } from '../../../types/whatsapp.ts'

interface MonitoringConfigSheetProps {
  group: IGroupView | null
  open: boolean
  onClose: () => void
}

interface StoreOption {
  key: string
  label: string
  marketplaces: Marketplace[]
  marketplace: Marketplace | null
}

const STORE_OPTIONS: StoreOption[] = [
  { key: 'shopee', label: MARKETPLACE_LABELS.shopee, marketplaces: ['shopee'], marketplace: 'shopee' },
  {
    key: 'mercadolivre',
    label: MARKETPLACE_LABELS.mercadolivre,
    marketplaces: ['mercadolivre'],
    marketplace: 'mercadolivre',
  },
  { key: 'amazon', label: MARKETPLACE_LABELS.amazon, marketplaces: ['amazon'], marketplace: 'amazon' },
  { key: 'magalu', label: MARKETPLACE_LABELS.magalu, marketplaces: ['magalu'], marketplace: 'magalu' },
  { key: 'aliexpress', label: MARKETPLACE_LABELS.aliexpress, marketplaces: ['aliexpress'], marketplace: 'aliexpress' },
  { key: 'netshoes', label: MARKETPLACE_LABELS.netshoes, marketplaces: ['netshoes'], marketplace: 'netshoes' },
  { key: 'awin', label: 'Lojas da Awin', marketplaces: AWIN_MARKETPLACES, marketplace: null },
]

function parseKeywords(value: string): string[] {
  return value
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean)
}

export default function MonitoringConfigSheet({ group, open, onClose }: MonitoringConfigSheetProps) {
  const queryClient = useQueryClient()
  const config = group?.monitoringConfig
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>(config?.marketplaces ?? [])
  const [requiredKeywords, setRequiredKeywords] = useState((config?.requiredKeywords ?? []).join(', '))
  const [blockedKeywords, setBlockedKeywords] = useState((config?.blockedKeywords ?? []).join(', '))
  const [repeatWindowHours, setRepeatWindowHours] = useState(String(config?.repeatWindowHours ?? 24))
  const [templateId, setTemplateId] = useState(config?.templateId ?? '')
  const [includeCoupon, setIncludeCoupon] = useState(config?.includeCoupon ?? true)
  const [autoOfferId, setAutoOfferId] = useState(config?.autoOfferId ?? '')
  const [storeError, setStoreError] = useState(false)

  const { data: templates } = useQuery({ queryKey: ['templates'], queryFn: templateApi.getAll })
  const { data: autoOffers } = useQuery({ queryKey: ['auto-offers'], queryFn: autoOfferApi.list })

  const templateOptions = [
    { value: '', label: 'Usar o template da automação' },
    ...(templates ?? []).map((template) => ({ value: template.templateId, label: template.name })),
  ]

  const autoOfferItems = autoOffers?.items ?? []
  const autoOfferOptions = autoOfferItems.map((autoOffer) => {
    const sendsToThisGroup = group ? autoOffer.groupIds.includes(group.groupId) : false
    return {
      value: autoOffer.autoOfferId,
      label: sendsToThisGroup ? `${autoOffer.name} (envia para este grupo)` : autoOffer.name,
      disabled: sendsToThisGroup,
    }
  })

  const groupId = group?.groupId ?? ''

  const save = useMutation({
    mutationFn: (input: IGroupMonitoringConfigInput) => groupApi.saveMonitoringConfig(groupId, input),
    onSuccess: (savedGroup, input) => {
      void queryClient.invalidateQueries({ queryKey: ['groups'] })
      void queryClient.invalidateQueries({ queryKey: ['group-stats'] })
      if (group?.monitoringEnabled) {
        toast.success('Configuração salva.')
      } else if (savedGroup.monitoringEnabled) {
        toast.success('Configuração salva e captura ativada.')
      } else if (input.autoOfferId) {
        toast.warning(
          'Configuração salva. A captura ficou desligada porque o seu plano atingiu o limite de grupos monitorados.',
        )
      } else {
        toast.info('Configuração salva. Escolha a automação de destino para ativar a captura.')
      }
      onClose()
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  function toggleStores(option: StoreOption) {
    const allSelected = option.marketplaces.every((marketplace) => marketplaces.includes(marketplace))
    setMarketplaces((current) => {
      if (allSelected) return current.filter((marketplace) => !option.marketplaces.includes(marketplace))
      return [...current, ...option.marketplaces.filter((marketplace) => !current.includes(marketplace))]
    })
    setStoreError(false)
  }

  function handleSave() {
    if (!group) return
    if (marketplaces.length === 0) {
      setStoreError(true)
      return
    }
    const parsedHours = Number(repeatWindowHours)
    const hours =
      repeatWindowHours.trim() === '' || !Number.isFinite(parsedHours)
        ? 24
        : Math.min(720, Math.max(1, Math.round(parsedHours)))
    save.mutate({
      marketplaces,
      requiredKeywords: parseKeywords(requiredKeywords),
      blockedKeywords: parseKeywords(blockedKeywords),
      repeatWindowHours: hours,
      templateId: templateId || null,
      includeCoupon,
      autoOfferId: autoOfferId || null,
    })
  }

  return (
    <Sheet open={open} onClose={onClose} title="Configurar grupo" description={group?.name} side="right">
      <div className="flex flex-1 flex-col">
        <div className="flex-1 space-y-6">
          <section className="space-y-4">
            <h3 className="text-base font-bold text-ink">Captura</h3>
            <div>
              <p className="mb-2 text-sm font-medium text-ink">Lojas permitidas</p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {STORE_OPTIONS.map((option) => {
                  const checked = option.marketplace
                    ? marketplaces.includes(option.marketplace)
                    : option.marketplaces.every((marketplace) => marketplaces.includes(marketplace))
                  return (
                    <label
                      key={option.key}
                      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-ink hover:bg-hover"
                    >
                      <input type="checkbox" className="size-4 accent-primary" checked={checked} onChange={() => toggleStores(option)} />
                      {option.marketplace ? (
                        <MarketplaceLogo marketplace={option.marketplace} />
                      ) : (
                        <Store className="size-4 shrink-0 text-muted" aria-hidden />
                      )}
                      <span>{option.label}</span>
                    </label>
                  )
                })}
              </div>
              {storeError && marketplaces.length === 0 ? (
                <p className="mt-2 text-sm text-danger">Escolha pelo menos uma loja.</p>
              ) : null}
            </div>
            <InputField
              label="Palavras obrigatórias"
              placeholder="oferta, promoção"
              value={requiredKeywords}
              onChange={(event) => setRequiredKeywords(event.target.value)}
              hint="Captura só quando houver pelo menos uma. Separe por vírgulas."
            />
            <InputField
              label="Palavras bloqueadas"
              placeholder="usado, indisponível"
              value={blockedKeywords}
              onChange={(event) => setBlockedKeywords(event.target.value)}
              hint="Ignora a oferta se houver qualquer uma delas."
            />
            <InputField
              label="Evitar produtos repetidos por (horas)"
              type="number"
              min={1}
              max={720}
              value={repeatWindowHours}
              onChange={(event) => setRepeatWindowHours(event.target.value)}
              hint="Mesmo produto e loja, mesmo que o link seja diferente."
            />
          </section>

          <section className="space-y-4 border-t border-line pt-6">
            <h3 className="text-base font-bold text-ink">Reconstrução</h3>
            <Select
              label="Template"
              value={templateId}
              onChange={setTemplateId}
              options={templateOptions}
              placeholder="Usar o template da automação"
            />
            <div>
              <div className="flex min-h-11 items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink">Incluir cupom quando compatível</p>
                <Toggle
                  checked={includeCoupon}
                  onChange={setIncludeCoupon}
                  label="Incluir cupom quando compatível"
                />
              </div>
              <p className="text-xs text-muted">
                Só entram cupons que você cadastrou na Vupia e que valem para o produto. Links, assinaturas e chamadas
                de terceiros nunca são reaproveitados.
              </p>
            </div>
          </section>

          <section className="space-y-4 border-t border-line pt-6">
            <h3 className="text-base font-bold text-ink">Destino</h3>
            {autoOffers && autoOfferItems.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted">
                  Crie uma Oferta automática com grupos e horários antes de ativar a captura.
                </p>
                <Link to="/offers/automatic" className="text-sm font-semibold text-primary hover:underline">
                  Criar Oferta automática
                </Link>
              </div>
            ) : (
              <Select
                label="Automação de destino"
                value={autoOfferId}
                onChange={setAutoOfferId}
                options={autoOfferOptions}
                placeholder="Selecionar automação"
              />
            )}
          </section>
        </div>

        <div className="sticky -bottom-6 -mx-6 -mb-6 mt-6 border-t border-line bg-surface px-6 py-4">
          <div className="flex gap-2 sm:justify-end">
            <Button variant="ghost" className="h-11 sm:h-10" onClick={onClose}>
              Cancelar
            </Button>
            <Button className="h-11 flex-1 whitespace-nowrap sm:h-10 sm:flex-none" loading={save.isPending} onClick={handleSave}>
              Salvar configuração
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
