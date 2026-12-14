import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Layers } from 'lucide-react'
import type { Report } from '../../lib/store'
import { CountUp } from '../fx'

export function CategoryRankChart({ items }: { items: Report[] }) {
  const [hoverName, setHoverName] = useState<string | null>(null)

  const rows = useMemo(() => {
    const map = new Map<string, { total: number; waiting: number; active: number; done: number }>()
    for (const r of items) {
      const cur = map.get(r.category) ?? { total: 0, waiting: 0, active: 0, done: 0 }
      cur.total += 1
      if (r.status === 'Menunggu Verifikasi') cur.waiting += 1
      else if (r.status === 'Selesai') cur.done += 1
      else if (['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status)) cur.active += 1
      map.set(r.category, cur)
    }
    return [...map.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 6)
  }, [items])

  const max = rows[0]?.[1].total ?? 1
  const totalReports = Math.max(items.length, 1)

  return (
    <section
      aria-label="Peringkat kategori fasilitas dilaporkan"
      className="flex min-w-0 flex-col justify-between rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-coral">
            <Layers className="size-4" aria-hidden="true" />
            Peringkat Masalah Terbanyak
          </span>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-navy sm:text-xl">
            Fasilitas Publik Paling Sering Dilaporkan
          </h2>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-progress" aria-hidden="true" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-civic" aria-hidden="true" />
            Diproses
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
            Menunggu
          </span>
        </div>
      </div>

      {rows.length ? (
        <ol className="mt-5 space-y-3">
          {rows.map(([name, stat], idx) => {
            const share = Math.round((stat.total / totalReports) * 100)
            const barWidth = (stat.total / max) * 100
            const donePct = (stat.done / stat.total) * 100
            const activePct = (stat.active / stat.total) * 100
            const waitingPct = Math.max(0, 100 - donePct - activePct)
            const isHot = hoverName === name

            return (
              <motion.li
                key={name}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                onMouseEnter={() => setHoverName(name)}
                onMouseLeave={() => setHoverName(null)}
                onClick={() => setHoverName(isHot ? null : name)}
                className={`rounded-2xl border p-3 transition-colors ${
                  isHot
                    ? 'border-civic/40 bg-haze/55 dark:border-blue-700/60 dark:bg-slate-800/80'
                    : 'border-line/70 bg-cloud/35 dark:border-slate-800 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold tabular-nums ${
                        idx === 0
                          ? 'bg-coral text-white'
                          : idx === 1
                            ? 'bg-civic text-white'
                            : 'bg-white text-navy ring-1 ring-line dark:bg-slate-800 dark:ring-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="truncate text-sm font-bold text-navy">{name}</span>
                  </div>

                  <div className="flex shrink-0 items-baseline gap-2">
                    <span className="text-xs font-semibold text-muted tabular-nums">{share}%</span>
                    <span className="font-display text-base font-extrabold text-navy tabular-nums">
                      <CountUp to={stat.total} />
                    </span>
                  </div>
                </div>

                <div
                  className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-line/60 dark:bg-slate-800 dark:ring-slate-700/60"
                  aria-hidden="true"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.55, delay: 0.1 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    style={{ width: `${barWidth}%`, originX: 0 }}
                    className="flex h-full overflow-hidden rounded-full"
                  >
                    {donePct > 0 && <span style={{ width: `${donePct}%` }} className="h-full bg-progress" />}
                    {activePct > 0 && <span style={{ width: `${activePct}%` }} className="h-full bg-civic" />}
                    {waitingPct > 0 && <span style={{ width: `${waitingPct}%` }} className="h-full bg-amber-500" />}
                  </motion.div>
                </div>
              </motion.li>
            )
          })}
        </ol>
      ) : (
        <p className="py-10 text-center text-sm text-muted">Belum ada data kategori untuk ditampilkan.</p>
      )}
    </section>
  )
}
