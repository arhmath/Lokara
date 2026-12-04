import { useMemo } from 'react'
import { motion } from 'motion/react'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

const ACCENTS = ['#f97316', '#35b779', '#2563eb', '#f59e0b', '#6366f1', '#0ea5e9']

export function AreaDistributionChart({ items }: { items: Report[] }) {
  const rows = useMemo(() => {
    const m = new Map<string, number>()
    items.forEach((r) => m.set(r.area, (m.get(r.area) ?? 0) + 1))
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [items])
  const max = rows[0]?.[1] ?? 1

  return (
    <Panel title="Sebaran per kecamatan di Kota Palu" className="lg:col-span-5">
      <ol className="space-y-3.5">
        {rows.map(([area, n], idx) => (
          <li key={area}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium text-navy">{area}</span>
              <span className="font-display font-bold tabular-nums text-navy">{n}</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-haze">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                style={{ width: `${(n / max) * 100}%`, originX: 0, backgroundColor: ACCENTS[idx % ACCENTS.length] }}
                className="h-full rounded-full"
              />
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
