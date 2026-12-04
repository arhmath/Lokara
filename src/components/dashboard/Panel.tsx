import type { ReactNode } from 'react'

export function Panel({
  title,
  subtitle,
  aside,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`overflow-hidden rounded-3xl border border-line bg-white shadow-soft ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-cloud/40 px-6 py-4">
        <div>
          <h2 className="font-display text-sm font-bold tracking-tight text-navy">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {aside && <div className="text-xs text-muted">{aside}</div>}
      </header>
      <div className="p-6">{children}</div>
    </section>
  )
}
