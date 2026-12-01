import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Clock, Image as ImageIcon, X } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'
import DatePicker from '../../../components/ui/DatePicker.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Modal from '../../../components/ui/Modal.tsx'
import MultiSelect from '../../../components/ui/MultiSelect.tsx'
import Select from '../../../components/ui/Select.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { autoOfferApi } from '../../../services/autoOfferApi.ts'
import { couponApi } from '../../../services/couponApi.ts'
import { marketplaceApi } from '../../../services/marketplaceApi.ts'
import { toApiError } from '../../../services/apiClient.ts'
import { formatBRL } from '../../../utils/format.ts'
import { MARKETPLACE_LABELS, MARKETPLACES } from '../../../types/marketplace.ts'
import type { Marketplace } from '../../../types/marketplace.ts'
import type {
  CouponBenefitType,
  CouponDiscountType,
  CouponRedeemType,
  CouponScopeType,
  ICoupon,
  ICouponInput,
} from '../../../types/coupon.ts'
import {
  centsToMoney,
  computeCouponPrice,
  formatCouponMessageBenefit,
  formatCouponOnlyMessage,
  isoToSaoPauloParts,
  parseMoneyToCents,
  toSaoPauloIso,
} from '../couponFormat.ts'

// ============================================================================
// CouponFormModal — cadastro/edição em duas etapas (benefício e regras), com
// prévia local. Valores monetários em CENTAVOS e datas de Brasília (-03:00).
// ============================================================================

interface CouponFormState {
  marketplace: Marketplace
  name: string
  benefitType: CouponBenefitType
  discountType: CouponDiscountType
  discountValue: string
  maxDiscount: string
  redeemType: CouponRedeemType
  code: string
  redeemUrl: string
  scopeType: CouponScopeType
  scopeStores: string
  scopeProducts: string
  scopeCategories: string[]
  minPurchase: string
  startDay: string
  startTime: string
  endDay: string
  endTime: string
  suggestInOffers: boolean
  includeInAutomations: boolean
  autoOfferIds: string[]
}

interface CouponFormModalProps {
  coupon: ICoupon | null
  initialStep?: 1 | 2
  defaultMarketplace?: Marketplace
  onClose: () => void
}

function initialForm(coupon: ICoupon | null, defaultMarketplace: Marketplace | undefined): CouponFormState {
  const start = isoToSaoPauloParts(coupon?.startsAt ?? null)
  const end = isoToSaoPauloParts(coupon?.endsAt ?? null)
  return {
    marketplace: coupon?.marketplace ?? defaultMarketplace ?? 'shopee',
    name: coupon?.name ?? '',
    benefitType: coupon?.benefitType ?? 'discount',
    discountType: coupon?.discountType ?? 'percent',
    discountValue:
      coupon?.benefitType === 'discount' && coupon.discountValue !== null
        ? coupon.discountType === 'fixed'
          ? centsToMoney(coupon.discountValue)
          : String(coupon.discountValue).replace('.', ',')
        : '',
    maxDiscount: centsToMoney(coupon?.maxDiscountCents ?? null),
    redeemType: coupon?.redeemType ?? 'code',
    code: coupon?.code ?? '',
    redeemUrl: coupon?.redeemUrl ?? '',
    scopeType: coupon?.scopeType ?? 'all',
    scopeStores: (coupon?.scopeStores ?? []).join('\n'),
    scopeProducts: (coupon?.scopeProducts ?? []).join('\n'),
    scopeCategories: coupon?.scopeCategories ?? [],
    minPurchase: centsToMoney(coupon?.minPurchaseCents ?? null),
    startDay: start.day,
    startTime: start.time,
    endDay: end.day,
    endTime: end.time,
    suggestInOffers: coupon?.suggestInOffers ?? true,
    includeInAutomations: coupon?.includeInAutomations ?? false,
    autoOfferIds: coupon?.autoOfferIds ?? [],
  }
}

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function parsePercent(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!normalized) return null
  const number = Number(normalized)
  return Number.isFinite(number) ? number : null
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function validateStep1(form: CouponFormState): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!form.name.trim()) errors.name = 'Informe o nome interno do cupom.'

  if (form.benefitType === 'discount') {
    if (form.discountType === 'percent') {
      const percent = parsePercent(form.discountValue)
      if (percent === null || !Number.isInteger(percent) || percent < 1 || percent > 100) {
        errors.discountValue = 'Informe um percentual inteiro entre 1 e 100.'
      }
      if (form.maxDiscount.trim()) {
        const max = parseMoneyToCents(form.maxDiscount)
        if (max === null || max <= 0) errors.maxDiscount = 'Informe um limite de desconto válido.'
      }
    } else {
      const fixed = parseMoneyToCents(form.discountValue)
      if (fixed === null || fixed <= 0) errors.discountValue = 'Informe um valor de desconto maior que zero.'
    }
  }

  if (form.redeemType !== 'link') {
    const code = form.code.trim()
    if (!code) errors.code = 'Informe o código do cupom.'
    else if (code.length < 2 || code.length > 40 || /\s/.test(code)) {
      errors.code = 'Use de 2 a 40 caracteres, sem espaços.'
    }
  }
  if (form.redeemType !== 'code') {
    const url = form.redeemUrl.trim()
    if (!url) errors.redeemUrl = 'Informe o link de resgate.'
    else if (!isHttpsUrl(url)) errors.redeemUrl = 'Informe um link https válido.'
  }

  return errors
}

function validateStep2(form: CouponFormState, isNewCoupon: boolean): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.scopeType === 'stores' && splitLines(form.scopeStores).length === 0) {
    errors.scopeStores = 'Informe ao menos uma loja.'
  }
  if (form.scopeType === 'products' && splitLines(form.scopeProducts).length === 0) {
    errors.scopeProducts = 'Informe ao menos um produto.'
  }
  if (form.scopeType === 'categories' && form.scopeCategories.length === 0) {
    errors.scopeCategories = 'Selecione ao menos uma categoria.'
  }
  if (form.includeInAutomations && form.autoOfferIds.length === 0) {
    errors.autoOfferIds = 'Selecione ao menos uma automação ou desligue esta opção.'
  }
  if (form.minPurchase.trim()) {
    const min = parseMoneyToCents(form.minPurchase)
    if (min === null || min < 0) errors.minPurchase = 'Informe uma compra mínima válida.'
  }
  const start = toSaoPauloIso(form.startDay, form.startTime, '00:00')
  const end = toSaoPauloIso(form.endDay, form.endTime, '23:59')
  if (isNewCoupon && end && new Date(end).getTime() <= Date.now()) {
    errors.endsAt = 'O término já passou.'
  } else if (start && end && end <= start) {
    errors.endsAt = 'O término deve ser depois do início.'
  }
  return errors
}

function buildCouponPayload(form: CouponFormState, paused: boolean): ICouponInput {
  const isDiscount = form.benefitType === 'discount'
  const isPercent = isDiscount && form.discountType === 'percent'
  const discountValue = isPercent
    ? parsePercent(form.discountValue)
    : isDiscount
      ? parseMoneyToCents(form.discountValue)
      : null
  return {
    marketplace: form.marketplace,
    name: form.name.trim(),
    benefitType: form.benefitType,
    discountType: isDiscount ? form.discountType : null,
    discountValue,
    maxDiscountCents: isPercent ? parseMoneyToCents(form.maxDiscount) : null,
    redeemType: form.redeemType,
    code: form.redeemType === 'link' ? null : form.code.trim() || null,
    redeemUrl: form.redeemType === 'code' ? null : form.redeemUrl.trim() || null,
    scopeType: form.scopeType,
    scopeStores: form.scopeType === 'stores' ? splitLines(form.scopeStores) : [],
    scopeProducts: form.scopeType === 'products' ? splitLines(form.scopeProducts) : [],
    scopeCategories: form.scopeType === 'categories' ? form.scopeCategories : [],
    minPurchaseCents: parseMoneyToCents(form.minPurchase),
    startsAt: toSaoPauloIso(form.startDay, form.startTime, '00:00'),
    endsAt: toSaoPauloIso(form.endDay, form.endTime, '23:59'),
    paused,
    suggestInOffers: form.suggestInOffers,
    includeInAutomations: form.includeInAutomations,
    autoOfferIds: form.includeInAutomations ? form.autoOfferIds : [],
  }
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  columns = 'grid-cols-2',
}: {
  label: string
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  columns?: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-1 rounded-lg bg-canvas p-1 ${columns}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 rounded-md px-2 text-sm transition-colors ${
            value === option.value
              ? 'bg-surface font-semibold text-ink shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function DateTimeRow({
  label,
  day,
  time,
  defaultTime,
  onDay,
  onTime,
  onClear,
  error,
}: {
  label: string
  day: string
  time: string
  defaultTime: string
  onDay: (value: string) => void
  onTime: (value: string) => void
  onClear: () => void
  error?: string
}) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label} <span className="text-xs font-normal italic text-muted">Opcional</span>
      </span>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <DatePicker
            aria-label={`Data de ${label.toLowerCase()}`}
            value={day}
            onChange={(value) => {
              onDay(value)
              if (value && !time) onTime(defaultTime)
            }}
          />
        </div>
        {day ? (
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1 sm:w-36 sm:flex-none">
              <Clock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="time"
                aria-label={`Hora de ${label.toLowerCase()}`}
                value={time}
                onChange={(event) => onTime(event.target.value)}
                className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-2 text-sm text-ink [color-scheme:light] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:[color-scheme:dark]"
              />
            </div>
            <button
              type="button"
              aria-label={`Limpar ${label.toLowerCase()}`}
              onClick={onClear}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-xs font-medium text-danger">{error}</p> : null}
    </div>
  )
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
  children,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
  children?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
        </div>
        <Toggle checked={checked} onChange={onChange} label={title} />
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  )
}

export default function CouponFormModal({
  coupon,
  initialStep = 1,
  defaultMarketplace,
  onClose,
}: CouponFormModalProps) {
  const queryClient = useQueryClient()
  const formRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<1 | 2>(initialStep)
  const [form, setForm] = useState<CouponFormState>(() => initialForm(coupon, defaultMarketplace))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewMode, setPreviewMode] = useState<'offer' | 'coupon'>('offer')

  const { data: catalog } = useQuery({
    queryKey: ['platforms', 'catalog'],
    queryFn: marketplaceApi.platformCatalog,
  })
  const { data: sources } = useQuery({
    queryKey: ['platforms', 'scrape-sources'],
    queryFn: marketplaceApi.scrapeSources,
  })
  const { data: autoOffers } = useQuery({ queryKey: ['auto-offers'], queryFn: autoOfferApi.list })

  const marketplaceOptions = useMemo(() => {
    const fromCatalog = (catalog ?? []).map((entry) => ({
      value: entry.marketplace,
      label: MARKETPLACE_LABELS[entry.marketplace],
    }))
    const options = fromCatalog.length > 0
      ? fromCatalog
      : MARKETPLACES.map((marketplace) => ({ value: marketplace, label: MARKETPLACE_LABELS[marketplace] }))
    if (!options.some((option) => option.value === form.marketplace)) {
      options.push({ value: form.marketplace, label: MARKETPLACE_LABELS[form.marketplace] })
    }
    return options
  }, [catalog, form.marketplace])

  const categoryOptions = useMemo(() => {
    const tree = sources?.tree ?? []
    if (tree.length > 0) {
      const labels = new Map(tree.map((node) => [node.id, node.label]))
      return tree.map((node) => ({
        value: node.id,
        label: node.parent ? `${labels.get(node.parent) ?? node.parent} › ${node.label}` : node.label,
      }))
    }
    return (sources?.categories ?? []).map((category) => ({ value: category.id, label: category.label }))
  }, [sources])

  const autoOfferOptions = useMemo(
    () => (autoOffers?.items ?? []).map((autoOffer) => ({ value: autoOffer.autoOfferId, label: autoOffer.name })),
    [autoOffers],
  )

  function setField<K extends keyof CouponFormState>(
    key: K,
    value: CouponFormState[K],
    errorKeys: string[] = [String(key)],
  ) {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!errorKeys.some((errorKey) => errorKey in current)) return current
      const next = { ...current }
      for (const errorKey of errorKeys) delete next[errorKey]
      return next
    })
  }

  function scrollToFirstError() {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('.text-danger')?.scrollIntoView({ block: 'center' })
    })
  }

  const save = useMutation({
    mutationFn: () => {
      const payload = buildCouponPayload(form, coupon?.paused ?? false)
      return coupon ? couponApi.update(coupon.couponId, payload) : couponApi.create(payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coupons'] })
      toast.success('Cupom salvo!')
      onClose()
    },
    onError: (error) => {
      const apiError = toApiError(error)
      toast.error(apiError.message)
      if (apiError.status === 409) {
        setErrors((current) => ({ ...current, code: apiError.message }))
        setStep(1)
        scrollToFirstError()
      }
    },
  })

  function handleContinue() {
    const next = validateStep1(form)
    setErrors(next)
    if (Object.keys(next).length > 0) {
      scrollToFirstError()
      return
    }
    setStep(2)
  }

  function handleSave() {
    const allErrors = { ...validateStep1(form), ...validateStep2(form, coupon === null) }
    setErrors(allErrors)
    if (Object.keys(allErrors).length > 0) {
      setStep(['name', 'discountValue', 'maxDiscount', 'code', 'redeemUrl'].some((key) => key in allErrors) ? 1 : 2)
      scrollToFirstError()
      return
    }
    save.mutate()
  }

  const currentDiscountValue =
    form.benefitType === 'discount'
      ? form.discountType === 'percent'
        ? parsePercent(form.discountValue)
        : parseMoneyToCents(form.discountValue)
      : null
  const currentMaxDiscount =
    form.benefitType === 'discount' && form.discountType === 'percent'
      ? parseMoneyToCents(form.maxDiscount)
      : null
  const currentMinPurchase = parseMoneyToCents(form.minPurchase)
  const previewBenefit = {
    benefitType: form.benefitType,
    discountType: form.benefitType === 'discount' ? form.discountType : null,
    discountValue: currentDiscountValue,
    maxDiscountCents: currentMaxDiscount,
  }
  const messageBenefitText = formatCouponMessageBenefit(previewBenefit)
  const previewCode = form.redeemType === 'link' ? '' : form.code.trim()
  const previewLink = form.redeemType === 'code' ? '' : form.redeemUrl.trim()
  const finalPrice = computeCouponPrice({ ...previewBenefit, minPurchaseCents: currentMinPurchase }, 21990)
  const offerPreview = [
    'Air fryer compacta 3,5L',
    'R$ 219,90',
    `🎟️ Cupom: ${previewCode || previewLink || '—'}`,
    ...(previewCode && previewLink ? [`🔗 Resgate: ${previewLink}`] : []),
    `💸 ${messageBenefitText}`,
    ...(finalPrice !== null ? [`🔥 Com cupom: ${formatBRL(finalPrice)}`] : []),
    '👉 https://s.shopee.com.br/exemplo',
  ].join('\n')
  const couponOnlyPreview = formatCouponOnlyMessage({
    marketplace: form.marketplace,
    ...previewBenefit,
    minPurchaseCents: currentMinPurchase,
    code: previewCode || null,
    redeemUrl: previewLink || null,
    scopeType: form.scopeType,
    scopeStores: splitLines(form.scopeStores),
    scopeProducts: splitLines(form.scopeProducts),
    scopeCategories: form.scopeCategories,
    endsAt: toSaoPauloIso(form.endDay, form.endTime, '23:59'),
  })

  return (
    <Modal
      open
      title={coupon ? 'Editar cupom' : 'Novo cupom'}
      description="Cadastro em duas etapas"
      onClose={onClose}
      className="max-w-xl overflow-x-hidden"
    >
      {previewOpen ? (
        <div className="space-y-4">
          <Segmented
            label="Prévia"
            options={[
              { value: 'offer', label: 'Na oferta' },
              { value: 'coupon', label: 'Somente cupom' },
            ]}
            value={previewMode}
            onChange={setPreviewMode}
          />
          <div className="rounded-xl bg-[#ECE5DD] p-4">
            <div className="ml-auto w-fit max-w-[95%] overflow-hidden rounded-lg rounded-tr-none bg-[#005C4B] text-[#E9EDEF] shadow-sm">
              {previewMode === 'offer' ? (
                <div className="flex h-28 w-full items-center justify-center rounded bg-black/10">
                  <ImageIcon className="size-8 text-[#E9EDEF]/60" aria-hidden />
                </div>
              ) : null}
              <p className="whitespace-pre-line break-words px-3 py-2 text-sm [overflow-wrap:anywhere]">
                {previewMode === 'offer' ? offerPreview : couponOnlyPreview}
              </p>
            </div>
            <p className="mt-2 text-xs text-muted">Prévia ilustrativa</p>
          </div>
          <div className="flex justify-end">
            <Button variant="outline" className="h-11 w-full sm:h-10 sm:w-auto" onClick={() => setPreviewOpen(false)}>
              Voltar ao cadastro
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div ref={formRef} className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span
                className={`flex size-6 items-center justify-center rounded-full ${
                  step === 1 ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                }`}
              >
                1
              </span>
              <span className={step === 1 ? 'text-ink' : 'text-muted'}>Benefício</span>
              <span className="h-px flex-1 bg-line" aria-hidden />
              <span
                className={`flex size-6 items-center justify-center rounded-full ${
                  step === 2 ? 'bg-primary text-white' : 'bg-hover text-muted'
                }`}
              >
                2
              </span>
              <span className={step === 2 ? 'text-ink' : 'text-muted'}>Regras e uso</span>
            </div>

            {step === 1 ? (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Plataforma"
                    value={form.marketplace}
                    onChange={(value) => setField('marketplace', value as Marketplace)}
                    options={marketplaceOptions}
                  />
                  <InputField
                    label="Nome interno"
                    placeholder="Ex: Cupom de outubro"
                    maxLength={80}
                    value={form.name}
                    error={errors.name}
                    onChange={(event) => setField('name', event.target.value)}
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-sm font-medium text-ink">Tipo de benefício</span>
                  <Segmented
                    label="Tipo de benefício"
                    options={[
                      { value: 'discount', label: 'Desconto no valor' },
                      { value: 'free_shipping', label: 'Frete grátis' },
                    ]}
                    value={form.benefitType}
                    onChange={(value) => setField('benefitType', value)}
                  />
                </div>

                {form.benefitType === 'discount' ? (
                  <>
                    <div>
                      <span className="mb-1.5 block text-sm font-medium text-ink">Desconto</span>
                      <Segmented
                        label="Tipo de desconto"
                        options={[
                          { value: 'percent', label: 'Percentual (%)' },
                          { value: 'fixed', label: 'Valor fixo (R$)' },
                        ]}
                        value={form.discountType}
                        onChange={(value) => setField('discountType', value)}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <InputField
                        label={form.discountType === 'percent' ? 'Valor do desconto (%)' : 'Valor do desconto (R$)'}
                        inputMode="decimal"
                        placeholder={form.discountType === 'percent' ? '10' : '29,90'}
                        value={form.discountValue}
                        error={errors.discountValue}
                        onChange={(event) => setField('discountValue', event.target.value)}
                      />
                      {form.discountType === 'percent' ? (
                        <InputField
                          label="Limite de desconto em reais (opcional)"
                          inputMode="decimal"
                          placeholder="30,00"
                          value={form.maxDiscount}
                          error={errors.maxDiscount}
                          onChange={(event) => setField('maxDiscount', event.target.value)}
                        />
                      ) : null}
                    </div>
                  </>
                ) : null}

                <div>
                  <h3 className="text-sm font-semibold text-ink">Como utilizar?</h3>
                  <p className="mt-0.5 text-xs text-muted">A forma de resgate é separada do benefício.</p>
                  <div className="mt-2">
                    <Segmented
                      label="Forma de resgate"
                      columns="grid-cols-1 sm:grid-cols-3"
                      options={[
                        { value: 'code', label: 'Digitar código' },
                        { value: 'link', label: 'Resgatar por link' },
                        { value: 'code_and_link', label: 'Resgatar e digitar código' },
                      ]}
                      value={form.redeemType}
                      onChange={(value) => setField('redeemType', value)}
                    />
                  </div>
                  <div className="mt-3 space-y-3">
                    {form.redeemType !== 'link' ? (
                      <InputField
                        label="Código do cupom"
                        placeholder="Ex: OUTUBRO10"
                        autoComplete="off"
                        maxLength={40}
                        value={form.code}
                        error={errors.code}
                        onChange={(event) => setField('code', event.target.value)}
                      />
                    ) : null}
                    {form.redeemType !== 'code' ? (
                      <InputField
                        label="Link de resgate"
                        type="url"
                        placeholder="https://..."
                        autoComplete="off"
                        maxLength={2048}
                        value={form.redeemUrl}
                        error={errors.redeemUrl}
                        onChange={(event) => setField('redeemUrl', event.target.value)}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <Select
                  label="Aplicação"
                  value={form.scopeType}
                  onChange={(value) => setField('scopeType', value as CouponScopeType)}
                  options={[
                    { value: 'all', label: 'Toda a plataforma' },
                    { value: 'stores', label: 'Lojas específicas' },
                    { value: 'products', label: 'Produtos específicos' },
                    { value: 'categories', label: 'Categorias específicas' },
                  ]}
                />

                {form.scopeType === 'stores' ? (
                  <div>
                    <label htmlFor="coupon-scope-stores" className="mb-1.5 block text-sm font-medium text-ink">
                      Lojas específicas
                    </label>
                    <textarea
                      id="coupon-scope-stores"
                      rows={3}
                      placeholder="Uma loja por linha"
                      value={form.scopeStores}
                      onChange={(event) => setField('scopeStores', event.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-surface p-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <p className="mt-1 text-xs text-muted">Só entra automático quando a oferta informa a loja.</p>
                    {errors.scopeStores ? <p className="mt-1 text-xs font-medium text-danger">{errors.scopeStores}</p> : null}
                  </div>
                ) : null}

                {form.scopeType === 'products' ? (
                  <div>
                    <label htmlFor="coupon-scope-products" className="mb-1.5 block text-sm font-medium text-ink">
                      Produtos específicos
                    </label>
                    <textarea
                      id="coupon-scope-products"
                      rows={3}
                      placeholder="Um link ou ID por linha"
                      value={form.scopeProducts}
                      onChange={(event) => setField('scopeProducts', event.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-surface p-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <p className="mt-1 text-xs text-muted">Um link ou ID por linha.</p>
                    {errors.scopeProducts ? <p className="mt-1 text-xs font-medium text-danger">{errors.scopeProducts}</p> : null}
                  </div>
                ) : null}

                {form.scopeType === 'categories' ? (
                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-ink">Categorias específicas</span>
                    <MultiSelect
                      label="Categorias específicas"
                      options={categoryOptions}
                      selected={form.scopeCategories}
                      onChange={(selected) => setField('scopeCategories', selected)}
                      placeholder="Selecionar categorias…"
                      searchPlaceholder="Buscar categoria…"
                      emptyMessage="Nenhuma categoria encontrada."
                    />
                    {errors.scopeCategories ? (
                      <p className="mt-1 text-xs font-medium text-danger">{errors.scopeCategories}</p>
                    ) : null}
                  </div>
                ) : null}

                <InputField
                  label="Compra mínima (opcional)"
                  inputMode="decimal"
                  placeholder="100,00"
                  value={form.minPurchase}
                  error={errors.minPurchase}
                  onChange={(event) => setField('minPurchase', event.target.value)}
                />

                <DateTimeRow
                  label="Início"
                  day={form.startDay}
                  time={form.startTime}
                  defaultTime="00:00"
                  onDay={(value) => setField('startDay', value, ['endsAt'])}
                  onTime={(value) => setField('startTime', value, ['endsAt'])}
                  onClear={() => {
                    setField('startDay', '', ['endsAt'])
                    setField('startTime', '')
                  }}
                />
                <DateTimeRow
                  label="Término"
                  day={form.endDay}
                  time={form.endTime}
                  defaultTime="23:59"
                  onDay={(value) => setField('endDay', value, ['endsAt'])}
                  onTime={(value) => setField('endTime', value, ['endsAt'])}
                  onClear={() => {
                    setField('endDay', '', ['endsAt'])
                    setField('endTime', '')
                  }}
                  error={errors.endsAt}
                />
                <p className="text-xs text-muted">
                  Horário de Brasília. Sem término, aparece como Sem data informada.
                </p>

                <ToggleRow
                  title="Sugerir em ofertas compatíveis"
                  description="Disponibiliza este cupom ao preparar produtos em Ofertas da Loja e Explorar ofertas."
                  checked={form.suggestInOffers}
                  onChange={(value) => setField('suggestInOffers', value)}
                />

                <ToggleRow
                  title="Incluir nas ofertas automáticas"
                  description="Inclui este cupom nas mensagens de produtos compatíveis das automações selecionadas."
                  checked={form.includeInAutomations}
                  onChange={(value) => setField('includeInAutomations', value)}
                >
                  {form.includeInAutomations ? (
                    <div>
                      <span className="mb-1.5 block text-sm font-medium text-ink">Automações</span>
                      <MultiSelect
                        label="Automações"
                        options={autoOfferOptions}
                        selected={form.autoOfferIds}
                        onChange={(selected) => setField('autoOfferIds', selected)}
                        placeholder="Selecionar automações…"
                        searchPlaceholder="Buscar automação…"
                        emptyMessage="Nenhuma automação encontrada."
                        placement="top"
                      />
                      {errors.autoOfferIds ? (
                        <p className="mt-1 text-xs font-medium text-danger">{errors.autoOfferIds}</p>
                      ) : null}
                    </div>
                  ) : null}
                </ToggleRow>

                <p className="text-xs text-muted">Salvar o cupom não envia mensagens agora.</p>
              </div>
            )}
          </div>

          <div className="sticky -bottom-6 -mx-6 -mb-6 mt-6 border-t border-line bg-surface px-6 py-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {step === 2 ? (
                  <Button variant="ghost" className="h-11 px-3" onClick={() => setStep(1)}>
                    Voltar
                  </Button>
                ) : null}
                <Button variant="ghost" className="h-11 px-3" onClick={() => setPreviewOpen(true)}>
                  Ver prévia
                </Button>
              </div>
              <Button
                className="h-11"
                loading={step === 2 && save.isPending}
                onClick={step === 1 ? handleContinue : handleSave}
              >
                {step === 1 ? 'Continuar' : 'Salvar cupom'}
              </Button>
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}
