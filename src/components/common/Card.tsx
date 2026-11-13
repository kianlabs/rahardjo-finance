import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  subtitle?: string
  children: ReactNode
  className?: string
  action?: ReactNode
}

export function Card({ title, subtitle, children, className = '', action }: CardProps) {
  return (
    <section className={`bg-cream-50 border border-cream-200 rounded-xl p-5 md:p-6 shadow-xs ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between pb-4 mb-4 border-b border-cream-200">
          <div>
            {title && <h2 className="text-lg font-semibold text-coffee-950">{title}</h2>}
            {subtitle && <p className="text-xs text-coffee-700 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </header>
      )}
      <div>{children}</div>
    </section>
  )
}

