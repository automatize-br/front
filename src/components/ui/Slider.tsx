interface SliderProps {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
  className?: string
  'aria-label': string
}

// ============================================================================
// Slider — controle deslizante de valor único (range nativo, sem dependências).
// `aria-label` é obrigatório para garantir nome acessível.
// ============================================================================

export default function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
}: SliderProps) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => onChange(Number(event.target.value))}
      className={`w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  )
}
