import { useState } from 'react'
import { motion } from 'motion/react'
import { allStatuses, statusHex, type Status } from '../../data'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

export function StatusMixChart({ items }: { items: Report[] }) {
  const [hot, setHot] = useState<Status | null>(null)
  const rows = allStatuses.map((s) => ({ s, n: items.filter((r) => r.status === s).length }))
  const total = Math.max(items.length, 1)

  return (
    <Panel title="Komposisi status" aside={<span className="tabular-nums">{items.length} laporan</span>} className="lg:col-span-5">
      <div className="flex h-3.5 gap-px overflow-hidden rounded-full bg-line" aria-hidden="true">
        {rows.filter((r) => r.n).map(({ s, n }) => (
          <motion.div
            key={s}
            initial={{ width: 0 }}
            animate={{ width: `${(n / total) * 100}%` }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            style={{ background: statusHex[s], opacity: hot && hot !== s ? 0.25 : 1 }}
            className="transition-opacity"
          />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-line text-sm">
        {rows.map(({ s, n }) => (
          <li
            key={s}
            onMouseEnter={() => setHot(s)}
            onMouseLeave={() => setHot(null)}
            className={`flex items-center gap-3 py-2 transition-opacity ${n === 0 ? 'opacity-45' : ''}`}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: statusHex[s] }} aria-hidden="true" />
            <span className="flex-1">{s}</span>
            <span className="w-8 text-right font-semibold tabular-nums">{n}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{Math.round((n / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
