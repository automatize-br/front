import { useId, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string | null
  hint?: ReactNode
  icon?: ReactNode
  showPasswordToggle?: boolean
  // Atributos data-* (ex.: data-lpignore/data-1p-ignore p/ bloquear autofill).
  [key: `data-${string}`]: unknown
}

export default function InputField({
  label,
  error,
  hint,
  icon,
  showPasswordToggle = false,
  type = 'text',
  id,
  className = '',
  ...props
}: InputFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const [visible, setVisible] = useState(false)
  const resolvedType = showPasswordToggle ? (visible ? 'text' : 'password') : type

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          type={resolvedType}
          aria-invalid={error ? true : undefined}
          className={`h-11 w-full rounded-lg border bg-surface px-3.5 text-sm text-ink placeholder:text-muted/70 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 read-only:bg-hover/30 disabled:cursor-not-allowed disabled:bg-hover/40 disabled:text-muted ${icon ? 'pl-10' : ''} ${showPasswordToggle ? 'pr-11' : ''} ${error ? 'border-danger focus:border-danger' : 'border-line-strong focus:border-primary'} ${className}`}
          {...props}
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-ink"
            aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
            tabIndex={-1}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
