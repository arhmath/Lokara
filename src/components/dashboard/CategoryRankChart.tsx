import { useMemo } from 'react'
import { motion } from 'motion/react'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

export function CategoryRankChart({ items }: { items: Report[] }) {
  const rows = useMemo(() => {
    const m = new Map<string, number>()
    items.forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + 1))
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [items])
  const max = rows[0]?.[1] ?? 1

  return (
    <Panel title="Jenis masalah terbanyak" className="lg:col-span-5">
      <ol className="space-y-4">
        {rows.map(([name, n]) => (
          <li key={name}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="leading-snug">{name}</span>
              <span className="font-semibold tabular-nums">{n}</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-haze">
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                style={{ width: `${(n / max) * 100}%`, originX: 0 }}
                className="h-full rounded-full bg-civic"
              />
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
