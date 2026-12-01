import type { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

export default function Card({ className = '', children, ...props }: CardProps) {
  return (
    <div className={`rounded-2xl bg-surface shadow-card ${className}`} {...props}>
      {children}
    </div>
  )
}
