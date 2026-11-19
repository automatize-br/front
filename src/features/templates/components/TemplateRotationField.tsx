import MultiSelect from '../../../components/ui/MultiSelect.tsx'
import type { IMessageTemplate } from '../../../types/message.ts'
import type { TemplateRotation } from '../../../types/autoOffer.ts'

interface TemplateRotationFieldProps {
  templates: IMessageTemplate[]
  selected: string[]
  onSelectedChange: (ids: string[]) => void
  rotation: TemplateRotation
  onRotationChange: (rotation: TemplateRotation) => void
  label: string
  placeholder: string
}

const MAX_TEMPLATES = 10

export default function TemplateRotationField({
  templates,
  selected,
  onSelectedChange,
  rotation,
  onRotationChange,
  label,
  placeholder,
}: TemplateRotationFieldProps) {
  const activeTemplates = templates.filter((template) => template.active)
  const currentSelected = selected.slice(0, MAX_TEMPLATES)

  function changeSelected(ids: string[]): void {
    onSelectedChange(ids.slice(0, MAX_TEMPLATES))
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink" aria-hidden>
        {label}
      </p>
      <MultiSelect
        label={label}
        options={activeTemplates.map((template) => ({ value: template.templateId, label: template.name }))}
        selected={currentSelected}
        onChange={changeSelected}
        placeholder={placeholder}
      />

      {currentSelected.length === 1 ? (
        <p className="text-xs text-muted">Escolha 2 ou mais para alternar as mensagens.</p>
      ) : null}

      {currentSelected.length >= 2 ? (
        <div>
          <p className="text-sm font-medium text-ink">Como alternar</p>
          <div
            role="radiogroup"
            aria-label="Como alternar os templates"
            className="mt-2 grid grid-cols-2 gap-2"
          >
            {(
              [
                { value: 'sequence', label: 'Em sequência', hint: 'Um depois do outro, nunca repete seguido' },
                { value: 'random', label: 'Aleatório', hint: 'Sorteia um a cada envio' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={rotation === option.value}
                onClick={() => onRotationChange(option.value)}
                className={`flex min-h-11 flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
                  rotation === option.value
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
      ) : null}
    </div>
  )
}
