import type { ReactNode } from 'react'

export function Panel({
  title,
  subtitle,
  aside,
  children,
  accentTop,
  className = '',
}: {
  title: ReactNode
  subtitle?: string
  aside?: ReactNode
  children: ReactNode
  accentTop?: 'civic' | 'coral' | 'progress' | 'amber'
  className?: string
}) {
  const topBar =
    accentTop === 'coral'
      ? 'border-t-4 border-t-coral'
      : accentTop === 'progress'
        ? 'border-t-4 border-t-progress'
        : accentTop === 'amber'
          ? 'border-t-4 border-t-amber'
          : accentTop === 'civic'
            ? 'border-t-4 border-t-civic'
            : ''

  return (
    <section className={`overflow-hidden rounded-2xl border border-line border-b-2 bg-white shadow-soft dark:border-slate-800 dark:border-b-slate-950 dark:bg-slate-900 ${topBar} ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/90 bg-cloud/70 px-5 py-4 sm:px-6 dark:bg-slate-800/60">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold tracking-tight text-navy">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>}
        </div>
        {aside && <div className="text-xs font-medium text-muted">{aside}</div>}
      </header>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}
