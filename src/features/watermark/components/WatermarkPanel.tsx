import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Badge from '../../../components/ui/Badge.tsx'
import Button from '../../../components/ui/Button.tsx'
import Card from '../../../components/ui/Card.tsx'
import InputField from '../../../components/ui/Input.tsx'
import Skeleton from '../../../components/ui/Skeleton.tsx'
import Slider from '../../../components/ui/Slider.tsx'
import Toggle from '../../../components/ui/Toggle.tsx'
import { toApiError } from '../../../services/apiClient.ts'
import { watermarkApi } from '../../../services/watermarkApi.ts'
import { WATERMARK_DEFAULTS } from '../../../types/watermark.ts'
import type { IWatermarkSettings, IWatermarkSettingsInput } from '../../../types/watermark.ts'
import WatermarkPreview from './WatermarkPreview.tsx'

const MODE_OPTIONS = [
  { value: 'text', label: 'Texto' },
  { value: 'logo', label: 'Logo' },
] as const

const POSITION_OPTIONS = [
  { value: 'top-left', label: 'Superior esquerdo' },
  { value: 'top-right', label: 'Superior direito' },
  { value: 'bottom-left', label: 'Inferior esquerdo' },
  { value: 'bottom-right', label: 'Inferior direito' },
] as const

const SIZE_OPTIONS = [
  { value: 'small', label: 'Pequeno' },
  { value: 'medium', label: 'Médio' },
  { value: 'large', label: 'Grande' },
] as const

const APPLY_OPTIONS = [
  { key: 'manual', label: 'Envio manual' },
  { key: 'scheduled', label: 'Agendamentos' },
  { key: 'autoOffers', label: 'Ofertas automáticas' },
  { key: 'copier', label: 'Copiador de Ofertas' },
] as const

function settingsToInput(settings: IWatermarkSettings): IWatermarkSettingsInput {
  return {
    enabled: settings.enabled,
    mode: settings.mode,
    text: settings.text,
    position: settings.position,
    size: settings.size,
    opacity: settings.opacity,
    contrastBackground: settings.contrastBackground,
    applyTo: { ...settings.applyTo },
  }
}

function WatermarkEditor({ settings }: { settings: IWatermarkSettings }) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<IWatermarkSettingsInput>(() => settingsToInput(settings))
  const [initial, setInitial] = useState<IWatermarkSettingsInput>(() => settingsToInput(settings))
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)

  useEffect(() => {
    if (!settings.hasLogo) return
    let cancelled = false
    let created: string | null = null
    void watermarkApi
      .getLogoBlobUrl()
      .then((url) => {
        if (cancelled) {
          if (url) URL.revokeObjectURL(url)
          return
        }
        created = url
        setLogoUrl((current) => {
          if (current && current !== url) URL.revokeObjectURL(current)
          return url
        })
      })
      .catch(() => {
        if (!cancelled) setLogoUrl(null)
      })
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [settings.hasLogo, settings.logoUpdatedAt])

  const save = useMutation({
    mutationFn: () => watermarkApi.saveSettings(form),
    onSuccess: (next) => {
      queryClient.setQueryData(['watermark-settings'], next)
      const saved = settingsToInput(next)
      setForm(saved)
      setInitial(saved)
      setSaveError(null)
      setLogoError(null)
      toast.success("Marca d'água salva.")
    },
    onError: (error) => {
      const apiError = toApiError(error)
      if (apiError.code === 'VALIDATION_ERROR') {
        setSaveError('Preencha o texto da marca.')
      } else if (apiError.code === 'WATERMARK_LOGO_MISSING') {
        setSaveError('Envie um logo para usar o modo Logo.')
      } else if (apiError.code === 'WATERMARK_LOGO_INVALID') {
        setLogoError(apiError.message)
      } else {
        setSaveError(apiError.message)
      }
    },
  })

  const upload = useMutation({
    mutationFn: (file: File) => watermarkApi.uploadLogo(file),
    onSuccess: (next) => {
      queryClient.setQueryData(['watermark-settings'], next)
      setLogoError(null)
    },
    onError: (error) => setLogoError(toApiError(error).message),
  })

  const removeLogo = useMutation({
    mutationFn: () => watermarkApi.deleteLogo(),
    onSuccess: (next) => {
      queryClient.setQueryData(['watermark-settings'], next)
      setLogoUrl((current) => {
        if (current) URL.revokeObjectURL(current)
        return null
      })
      setLogoError(null)
    },
    onError: (error) => setLogoError(toApiError(error).message),
  })

  function update<K extends keyof IWatermarkSettingsInput>(key: K, value: IWatermarkSettingsInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    setSaveError(null)
  }

  function updateApply(key: keyof IWatermarkSettingsInput['applyTo'], checked: boolean) {
    setForm((current) => ({ ...current, applyTo: { ...current.applyTo, [key]: checked } }))
    setSaveError(null)
  }

  function resetForm() {
    setForm(settingsToInput(WATERMARK_DEFAULTS))
    setSaveError(null)
    setLogoError(null)
  }

  function onLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) upload.mutate(file)
  }

  const sizeIndex = SIZE_OPTIONS.findIndex((option) => option.value === form.size)
  const dirty = JSON.stringify(form) !== JSON.stringify(initial)

  return (
    <div className="grid gap-6 lg:grid-cols-[11fr_9fr]">
      <Card className="min-w-0 p-6 lg:col-start-1 lg:row-start-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-ink">Sua marca nas ofertas</h2>
            <p className="mt-0.5 text-xs text-muted">Adicione seu @ ou sua logo às imagens enviadas aos grupos.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-ink">Ativar marca d'água</span>
            <Toggle
              checked={form.enabled}
              onChange={(checked) => update('enabled', checked)}
              label="Ativar marca d'água"
            />
          </div>
        </div>

        <div className="mt-5 flex w-full rounded-lg border border-line-strong bg-canvas p-1 sm:w-[260px]">
          {MODE_OPTIONS.map((option) => {
            const active = form.mode === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => update('mode', option.value)}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                  active ? 'bg-primary text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        {form.mode === 'text' ? (
          <div className="mt-4">
            <InputField
              label="Texto da marca"
              placeholder="@seuperfil"
              maxLength={40}
              value={form.text}
              onChange={(event) => update('text', event.target.value)}
            />
          </div>
        ) : (
          <div className="mt-4">
            <p className="mb-1.5 text-sm font-medium text-ink">Logo</p>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-canvas p-3">
              {logoUrl ? (
                <div className="flex h-12 w-28 items-center justify-center rounded-md bg-[#2f2b28] p-1.5">
                  <img src={logoUrl} alt="Logo atual" className="max-h-full max-w-full object-contain" />
                </div>
              ) : settings.hasLogo ? (
                <Skeleton className="h-12 w-28" />
              ) : (
                <div className="flex h-12 w-28 items-center justify-center rounded-md border border-dashed border-line text-xs text-muted">
                  Sem logo
                </div>
              )}
              <Button variant="outline" loading={upload.isPending} onClick={() => fileInputRef.current?.click()}>
                {settings.hasLogo ? 'Trocar logo' : 'Enviar logo'}
              </Button>
              {settings.hasLogo ? (
                <Button variant="ghost" loading={removeLogo.isPending} onClick={() => removeLogo.mutate()}>
                  Remover
                </Button>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                aria-label="Enviar logo"
                onChange={onLogoChange}
              />
            </div>
            {logoError ? <p className="mt-1.5 text-xs font-medium text-danger">{logoError}</p> : null}
            <p className="mt-1.5 text-xs text-muted">PNG ou JPG, até 1 MB. Prefira fundo transparente.</p>
          </div>
        )}

        <div className="mt-5">
          <p className="mb-1.5 text-sm font-medium text-ink">Posição</p>
          <div className="grid grid-cols-2 gap-2">
            {POSITION_OPTIONS.map((option) => {
              const active = form.position === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update('position', option.value)}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-line-strong text-ink hover:border-primary/50'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-ink">
              Tamanho · <span className="text-muted">{SIZE_OPTIONS[sizeIndex]?.label}</span>
            </p>
            <Slider
              aria-label="Tamanho"
              min={0}
              max={2}
              step={1}
              value={sizeIndex}
              onChange={(index) => update('size', SIZE_OPTIONS[index].value)}
              className="mt-2"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-ink">
              Opacidade · <span className="text-muted">{form.opacity}%</span>
            </p>
            <Slider
              aria-label="Opacidade"
              min={10}
              max={100}
              step={5}
              value={form.opacity}
              onChange={(opacity) => update('opacity', opacity)}
              className="mt-2"
            />
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2.5">
          <Toggle
            checked={form.contrastBackground}
            onChange={(checked) => update('contrastBackground', checked)}
            label="Fundo de contraste"
          />
          <div className="text-sm">
            <p className="font-medium text-ink">Fundo de contraste</p>
            <p className="text-xs text-muted">Melhora a leitura sobre fotos claras.</p>
          </div>
        </div>
      </Card>

      <Card className="min-w-0 p-6 lg:col-start-2 lg:row-start-1 lg:self-start">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-ink">Prévia no WhatsApp</h2>
          <Badge variant="success">Ao vivo</Badge>
        </div>
        <WatermarkPreview settings={form} logoUrl={logoUrl} />
      </Card>

      <Card className="min-w-0 p-6 lg:col-start-1 lg:row-start-2">
        <h2 className="text-sm font-bold text-ink">Aplicar automaticamente em</h2>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {APPLY_OPTIONS.map((option) => (
            <label
              key={option.key}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-sm text-ink hover:bg-hover"
            >
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={form.applyTo[option.key]}
                onChange={(event) => updateApply(option.key, event.target.checked)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </Card>

      <div className="space-y-3 lg:col-start-2 lg:row-start-2 lg:self-end">
        {saveError ? (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{saveError}</p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={resetForm}>
            Restaurar padrão
          </Button>
          <Button loading={save.isPending} disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            Salvar alterações
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function WatermarkPanel() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['watermark-settings'],
    queryFn: watermarkApi.getSettings,
  })

  if (isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[11fr_9fr]">
        <div className="space-y-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="h-[560px]" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <Card className="p-6">
        <p className="text-sm text-danger">Não foi possível carregar a marca d'água.</p>
        <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </Card>
    )
  }

  return <WatermarkEditor settings={data} />
}
