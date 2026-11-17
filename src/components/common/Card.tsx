import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  subtitle?: string
  children: ReactNode
  className?: string
  action?: ReactNode
  badge?: ReactNode
}

export function Card({ title, subtitle, children, className = '', action, badge }: CardProps) {
  return (
    <section className={`bg-white border border-stone-200/80 rounded-2xl p-5 md:p-6 shadow-[0_1px_4px_rgba(43,30,22,0.04)] ${className}`}>
      {(title || action || badge) && (
        <header className="flex items-start justify-between gap-4 pb-4 mb-4 border-b border-stone-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              {title && (
                <h2 className="text-base md:text-lg font-bold text-stone-900 tracking-tight">
                  {title}
                </h2>
              )}
              {badge && <div>{badge}</div>}
            </div>
            {subtitle && (
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div>{children}</div>
    </section>
  )
}
