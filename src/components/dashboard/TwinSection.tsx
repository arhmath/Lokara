import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ReportMap } from '../ReportMap'
import { Legend, PriorityBadge, StatusBadge } from '../ui'
import type { CameraPreset } from '../twin3d/geometry'
import { fmt, type Report } from '../../lib/store'
import { Panel } from './Panel'

const PaluTwin3D = lazy(() => import('../twin3d/PaluTwin3D'))

export function TwinSection({
  title,
  subtitle,
  reports,
  selected,
  onSelect,
  preset,
  onPreset,
  detailBase = '/reports',
  layoutPrefix = 'twin',
  className = '',
}: {
  title: string
  subtitle?: string
  reports: Report[]
  selected: Report | null
  onSelect: (r: Report) => void
  preset: CameraPreset
  onPreset: (p: CameraPreset) => void
  detailBase?: string
  layoutPrefix?: string
  className?: string
}) {
  const [view, setView] = useState<'split' | '3d' | 'map'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? '3d' : 'split',
  )

  return (
    <Panel
      title={title}
      subtitle={subtitle}
      className={className}
      aside={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-line bg-white p-1 dark:bg-slate-800" role="group" aria-label="Sudut kamera 3D">
            {([
              ['overview', 'Menyeluruh'],
              ['bay', 'Teluk Palu'],
              ['focus', 'Fokus Titik'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={preset === k}
                onClick={() => onPreset(k)}
                className={`relative min-h-11 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors sm:min-h-9 ${
                  preset === k ? 'text-white' : 'text-muted hover:text-navy'
                }`}
              >
                {preset === k && (
                  <motion.span
                    layoutId={`${layoutPrefix}-cam`}
                    className="absolute inset-0 rounded-lg bg-civic"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-line bg-white p-1 dark:bg-slate-800" role="group" aria-label="Mode tampilan spasial">
            {([
              ['split', '3D + Peta'],
              ['3d', 'Kota 3D'],
              ['map', 'Peta 2D'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={view === k}
                onClick={() => setView(k)}
                className={`relative min-h-11 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors sm:min-h-9 ${
                  view === k ? 'text-white' : 'text-muted hover:text-navy'
                }`}
              >
                {view === k && (
                  <motion.span
                    layoutId={`${layoutPrefix}-view`}
                    className="absolute inset-0 rounded-lg bg-[#172b4d] dark:bg-coral"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <Legend />
        <span className="text-xs font-semibold text-muted tabular-nums">
          Menampilkan {reports.length} titik laporan
        </span>
      </div>

      <div className={`grid gap-4 ${view === 'split' ? 'xl:grid-cols-2' : 'grid-cols-1'}`}>
        {(view === 'split' || view === '3d') && (
          <Suspense
            fallback={
              <div role="status" aria-label="Memuat peta Kota Palu 3D" className="flex h-[360px] flex-col justify-between rounded-2xl border border-line bg-haze/70 p-5 sm:h-[420px] dark:bg-slate-800/70">
                <div className="h-4 w-44 animate-pulse rounded-full bg-white/70 dark:bg-slate-700" />
                <div className="mx-auto h-44 w-64 animate-pulse rounded-2xl bg-white/60 dark:bg-slate-700" />
                <div className="flex gap-2">
                  <div className="h-8 w-24 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                  <div className="h-8 w-24 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                </div>
              </div>
            }
          >
            <PaluTwin3D
              reports={reports}
              selectedId={selected?.id ?? null}
              onSelect={onSelect}
              preset={preset}
              className="h-[360px] w-full sm:h-[420px]"
            />
          </Suspense>
        )}
        {(view === 'split' || view === 'map') && (
          <ReportMap
            reports={reports}
            selectedId={selected?.id ?? null}
            onSelect={onSelect}
            detailBase={detailBase}
            className="z-0 h-[360px] w-full !rounded-2xl sm:h-[420px]"
          />
        )}
      </div>

      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-cloud/75 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:bg-slate-800/75"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="whitespace-nowrap rounded-md bg-civic/10 px-2 py-0.5 text-xs font-extrabold text-civic tabular-nums dark:bg-civic/20 dark:text-blue-200">
                  {selected.code}
                </span>
                <StatusBadge status={selected.status} />
                {selected.priority && <PriorityBadge priority={selected.priority} />}
                <span className="text-xs font-medium text-muted">
                  {selected.area} · {fmt(selected.createdAt)}
                  {selected.demo ? ' · Data simulasi' : ''}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 font-display text-base font-bold text-navy sm:truncate">{selected.title}</p>
            </div>
            <Link
              to={`${detailBase}/${selected.id}`}
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-xl border border-civic/30 bg-white px-4 py-2 text-xs font-bold text-civic transition-colors hover:bg-civic hover:text-white sm:w-auto dark:bg-slate-900"
            >
              Buka Rincian &amp; Riwayat
            </Link>
          </motion.div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-cloud/50 px-4 py-3 text-center text-xs font-medium text-muted">
            Belum ada titik yang dipilih. Klik salah satu pin pada peta atau miniatur 3D untuk melihat ringkasan laporan.
          </p>
        )}
      </AnimatePresence>
    </Panel>
  )
}
