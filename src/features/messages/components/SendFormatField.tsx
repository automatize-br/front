import type { SendFormat } from '../../../types/message.ts'

const OPTIONS = [
  {
    value: 'image',
    label: 'Foto + texto',
    hint: 'A foto vai como imagem, com o texto embaixo',
  },
  {
    value: 'link_preview',
    label: 'Prévia do link',
    hint: 'Cartão com foto que abre a oferta, sem salvar na galeria',
  },
] as const

interface SendFormatFieldProps {
  value: SendFormat
  onChange: (value: SendFormat) => void
  label?: string
}

export default function SendFormatField({
  value,
  onChange,
  label = 'Formato da oferta',
}: SendFormatFieldProps) {
  return (
    <div>
      <p className="text-sm font-medium text-ink">{label}</p>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-2 gap-2">
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex min-h-11 flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
              value === option.value
                ? 'border-primary bg-primary/5 text-ink'
                : 'border-line text-muted hover:bg-hover'
            }`}
          >
            <span className="text-sm font-medium leading-tight">{option.label}</span>
            <span className="mt-0.5 text-[11px] leading-tight text-muted">{option.hint}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
