import { Bookmark, Check } from 'lucide-react'
import Button from '../../../components/ui/Button.tsx'

interface BulkSaveBarProps {
  allSelected: boolean
  selectedCount: number
  selectableCount: number
  saving: boolean
  onToggleAll: (value: boolean) => void
  onSave: () => void
}

export default function BulkSaveBar({
  allSelected,
  selectedCount,
  selectableCount,
  saving,
  onToggleAll,
  onSave,
}: BulkSaveBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={allSelected}
          disabled={selectableCount === 0}
          onClick={() => onToggleAll(!allSelected)}
          className="flex items-center gap-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span
            aria-hidden
            className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
              allSelected ? 'border-primary bg-primary text-white' : 'border-line-strong'
            }`}
          >
            {allSelected ? <Check className="size-3.5" /> : null}
          </span>
          Selecionar todas
        </button>
        <span className="text-xs text-muted">{selectedCount} selecionada(s)</span>
      </div>
      <Button loading={saving} disabled={selectedCount === 0} onClick={onSave}>
        <Bookmark className="size-4" aria-hidden />
        Salvar selecionadas
      </Button>
    </div>
  )
}
