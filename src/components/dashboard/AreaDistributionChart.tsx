import { useMemo } from 'react'
import { motion } from 'motion/react'
import { MapPin } from 'lucide-react'
import { regions } from '../../data'
import type { Report } from '../../lib/store'
import { CountUp } from '../fx'

export function AreaDistributionChart({
  items,
  selectedArea,
  onSelectArea,
}: {
  items: Report[]
  selectedArea?: string | null
  onSelectArea?: (area: string | null) => void
}) {
  const rows = useMemo(() => {
    return regions
      .map((area) => {
        const subset = items.filter((r) => r.area === area)
        return {
          area,
          total: subset.length,
          waiting: subset.filter((r) => r.status === 'Menunggu Verifikasi').length,
          active: subset.filter((r) =>
            ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status),
          ).length,
          done: subset.filter((r) => r.status === 'Selesai').length,
        }
      })
      .sort((a, b) => b.total - a.total)
  }, [items])

  const max = Math.max(1, rows[0]?.total ?? 1)

  return (
    <section
      aria-label="Sebaran laporan per kecamatan Kota Palu"
      className="flex min-w-0 flex-col justify-between rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-civic">
            <MapPin className="size-4" aria-hidden="true" />
            Peta Beban 8 Kecamatan
          </span>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-navy sm:text-xl">
            Sebaran Laporan per Kecamatan Kota Palu
          </h2>
        </div>

        {onSelectArea && selectedArea && (
          <button
            type="button"
            onClick={() => onSelectArea(null)}
            className="rounded-xl border border-civic/30 bg-haze px-3 py-1.5 text-xs font-bold text-civic transition-colors hover:bg-civic hover:text-white dark:bg-blue-950/60"
          >
            Tampilkan Semua
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {rows.map((row, idx) => {
          const isSelected = selectedArea === row.area
          const ratio = Math.round((row.total / max) * 100)
          const isTop = idx === 0 && row.total > 0

          return (
            <motion.button
              key={row.area}
              type="button"
              onClick={() => onSelectArea?.(isSelected ? null : row.area)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              transition={{ duration: 0.3, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              aria-pressed={isSelected}
              className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-colors ${
                isSelected
                  ? 'border-civic bg-haze/75 shadow-sm dark:border-blue-500 dark:bg-blue-950/50'
                  : 'border-line/80 bg-cloud/35 hover:border-civic/45 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:bg-slate-800/80'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="selected-area-ring"
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-civic"
                />
              )}

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-navy">{row.area}</span>
                    {isTop && (
                      <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold text-orange-950 dark:bg-orange-950/80 dark:text-orange-200">
                        Tertinggi
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted tabular-nums">
                    <span>{row.waiting} baru</span>
                    <span aria-hidden="true">·</span>
                    <span>{row.active} proses</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-progress-deep">{row.done} selesai</span>
                  </p>
                </div>

                <span className="font-display text-2xl font-extrabold text-navy tabular-nums">
                  <CountUp to={row.total} />
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-line/50 dark:bg-slate-800 dark:ring-slate-700/60" aria-hidden="true">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.55, delay: 0.12 + idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  style={{ width: `${ratio}%`, originX: 0 }}
                  className={`h-full rounded-full ${isTop ? 'bg-coral' : 'bg-civic'}`}
                />
              </div>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
