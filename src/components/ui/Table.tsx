import type { ReactNode, TableHTMLAttributes } from 'react'

// ============================================================================
// Table — tabela estilizada (padrão Vupia). Wrapper + helpers de célula.
// Uso: <Table><thead>…</thead><tbody>…</tbody></Table> com as classes abaixo.
// ============================================================================

interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  children: ReactNode
}

export default function Table({ className = '', children, ...props }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-sm ${className}`} {...props}>
        {children}
      </table>
    </div>
  )
}

/** Classes utilitárias para o cabeçalho/corpo no padrão da plataforma. */
export const tableHeadClass = 'border-b border-line text-xs uppercase tracking-wide text-muted'
export const tableRowClass = 'border-b border-line/60 last:border-0'
export const tableCellClass = 'py-3 pr-4'
