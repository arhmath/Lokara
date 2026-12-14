import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { PieChart } from 'lucide-react'
import { allStatuses, statusHex, type Status } from '../../data'
import type { Report } from '../../lib/store'
import { CountUp } from '../fx'

export function StatusMixChart({ items }: { items: Report[] }) {
  const [hot, setHot] = useState<Status | null>(null)
  const rows = useMemo(
    () => allStatuses.map((s) => ({ s, n: items.filter((r) => r.status === s).length })),
    [items],
  )
  const total = Math.max(items.length, 1)

  const received = items.filter((r) => r.status === 'Menunggu Verifikasi').length
  const verifiedAndActive = items.filter((r) =>
    ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status),
  ).length
  const completed = items.filter((r) => r.status === 'Selesai').length

  const R = 58
  const C = 2 * Math.PI * R
  const segments = useMemo(() => {
    let acc = 0
    return rows
      .filter((r) => r.n > 0)
      .map((r) => {
        const len = (r.n / total) * C
        const offset = -acc
        acc += len
        return { ...r, len, offset, pct: Math.round((r.n / total) * 100) }
      })
  }, [rows, total, C])

  const activeRow = hot ? rows.find((r) => r.s === hot) : null

  return (
    <section
      aria-label="Komposisi status laporan"
      className="flex min-w-0 flex-col justify-between rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-progress-deep">
            <PieChart className="size-4" aria-hidden="true" />
            Pemisahan Status (FR-11)
          </span>
          <span className="rounded-lg bg-cloud px-2.5 py-1 text-xs font-extrabold text-navy tabular-nums dark:bg-slate-800">
            <CountUp to={items.length} /> total
          </span>
        </div>
        <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-navy sm:text-xl">
          Proporsi Verifikasi & Tindak Lanjut
        </h2>

        {/* Tiga kelompok utama FR-11 */}
        <div className="mt-4 grid grid-cols-1 gap-2 text-center text-xs min-[380px]:grid-cols-3">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/75 p-2 sm:p-2.5 dark:border-amber-800/50 dark:bg-amber-950/35">
            <p className="font-semibold text-amber-950 dark:text-amber-200">Baru Masuk</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-amber-950 tabular-nums dark:text-amber-100">
              <CountUp to={received} />
            </p>
          </div>
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/75 p-2.5 dark:border-blue-800/50 dark:bg-blue-950/35">
            <p className="font-semibold text-blue-950 dark:text-blue-200">Diverifikasi</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-blue-950 tabular-nums dark:text-blue-100">
              <CountUp to={verifiedAndActive} />
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/75 p-2.5 dark:border-emerald-800/50 dark:bg-emerald-950/35">
            <p className="font-semibold text-emerald-950 dark:text-emerald-200">Selesai</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-950 tabular-nums dark:text-emerald-100">
              <CountUp to={completed} />
            </p>
          </div>
        </div>
      </div>

      {/* Cincin Donat SVG Interaktif + Legenda */}
      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[152px_minmax(0,1fr)]">
        <div className="relative mx-auto grid size-[152px] place-items-center">
          <svg viewBox="0 0 148 148" className="size-full -rotate-90" role="img" aria-label="Diagram cincin proporsi status">
            <circle
              cx="74"
              cy="74"
              r={R}
              fill="none"
              stroke="currentColor"
              strokeWidth="16"
              className="text-haze dark:text-slate-800"
            />
            {segments.map((seg, idx) => {
              const isHot = hot === seg.s
              const dimmed = hot !== null && !isHot
              return (
                <motion.circle
                  key={seg.s}
                  cx="74"
                  cy="74"
                  r={R}
                  fill="none"
                  stroke={statusHex[seg.s]}
                  strokeWidth={isHot ? 20 : 16}
                  strokeLinecap="butt"
                  strokeDasharray={`${Math.max(seg.len - 2, 1)} ${C}`}
                  strokeDashoffset={seg.offset}
                  initial={{ opacity: 0, strokeDasharray: `0 ${C}` }}
                  animate={{
                    opacity: dimmed ? 0.28 : 1,
                    strokeDasharray: `${Math.max(seg.len - 2, 1)} ${C}`,
                  }}
                  transition={{
                    strokeDasharray: { duration: 0.7, delay: idx * 0.07, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.18 },
                  }}
                  onMouseEnter={() => setHot(seg.s)}
                  onMouseLeave={() => setHot(null)}
                  onClick={() => setHot(hot === seg.s ? null : seg.s)}
                  className="cursor-pointer transition-[stroke-width] duration-200"
                />
              )
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <AnimatePresence mode="wait">
              {activeRow ? (
                <motion.div
                  key={activeRow.s}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.15 }}
                >
                  <p className="font-display text-2xl font-extrabold text-navy tabular-nums">
                    {items.length ? Math.round((activeRow.n / total) * 100) : 0}%
                  </p>
                  <p className="line-clamp-2 text-[10px] font-bold leading-tight text-muted">{activeRow.s}</p>
                </motion.div>
              ) : (
                <motion.div
                  key="all"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.15 }}
                >
                  <p className="font-display text-2xl font-extrabold text-navy tabular-nums">{items.length}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Laporan</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <ul className="space-y-1 text-xs">
          {rows.map(({ s, n }) => {
            const isHot = hot === s
            const pct = items.length ? Math.round((n / total) * 100) : 0
            return (
              <li key={s}>
                <button
                  type="button"
                  aria-pressed={isHot}
                  onMouseEnter={() => setHot(s)}
                  onMouseLeave={() => setHot(null)}
                  onFocus={() => setHot(s)}
                  onBlur={() => setHot(null)}
                  onClick={() => setHot(isHot ? null : s)}
                  className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors sm:min-h-9 sm:py-1.5 ${
                    isHot
                      ? 'bg-cloud font-bold dark:bg-slate-800'
                      : n === 0
                        ? 'opacity-50'
                        : 'hover:bg-cloud/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: statusHex[s] }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate font-semibold text-navy">{s}</span>
                  <span className="font-bold text-navy tabular-nums">{n}</span>
                  <span className="w-9 text-right font-semibold text-muted tabular-nums">{pct}%</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
