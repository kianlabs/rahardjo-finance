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
    <section
      className={`bg-[#FFFDF8] border border-[#F0E6D6] rounded-2xl p-5 md:p-6 shadow-[0_1px_4px_rgba(43,27,20,0.04)] ${className}`}
    >
      {(title || action || badge) && (
        <header className="flex items-start justify-between gap-4 pb-4 mb-4 border-b border-[#F0E6D6]/60">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              {title && (
                <h2 className="text-base md:text-lg font-semibold text-[#2A1A12] tracking-tight">
                  {title}
                </h2>
              )}
              {badge && <div>{badge}</div>}
            </div>
            {subtitle && (
              <p className="text-xs text-[#8A7766] mt-1 leading-relaxed">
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
