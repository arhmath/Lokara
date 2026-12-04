import { motion } from 'motion/react'
import { CountUp } from '../fx'

export type KpiItem = {
  label: string
  value: number
  note: string
  dotColor?: string
  valueClass?: string
}

export function KpiStrip({ items, ariaLabel = 'Ringkasan laporan' }: { items: KpiItem[]; ariaLabel?: string }) {
  return (
    <dl className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label={ariaLabel}>
      {items.map((item, idx) => (
        <motion.div
          key={item.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: idx * 0.05 }}
          whileHover={{ y: -3 }}
          className="rounded-3xl border border-line bg-white px-5 py-5 shadow-soft transition-shadow hover:shadow-lift dark:bg-slate-900"
        >
          <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            {item.dotColor && <span className="size-2 rounded-full" style={{ background: item.dotColor }} aria-hidden="true" />}
            {item.label}
          </dt>
          <dd className="mt-3">
            <CountUp to={item.value} className={`block font-display text-4xl font-bold tracking-tight tabular-nums ${item.valueClass ?? 'text-navy'}`} />
            <span className="mt-1 block text-xs text-muted">{item.note}</span>
          </dd>
        </motion.div>
      ))}
    </dl>
  )
}
