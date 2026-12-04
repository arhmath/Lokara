import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ReportMap } from '../ReportMap'
import { StatusBadge } from '../ui'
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
}) {
  const [view, setView] = useState<'split' | '3d' | 'map'>('split')

  return (
    <Panel
      title={title}
      subtitle={subtitle}
      className="mt-6"
      aside={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-white p-1 dark:bg-slate-800" role="group" aria-label="Kamera 3D">
            {([
              ['overview', 'Overview'],
              ['bay', 'Teluk Palu'],
              ['focus', 'Fokus Pin'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={preset === k}
                onClick={() => onPreset(k)}
                className={`relative cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-colors ${preset === k ? 'text-white' : 'text-muted hover:text-navy'}`}
              >
                {preset === k && (
                  <motion.span layoutId={`${layoutPrefix}-cam`} className="absolute inset-0 rounded-lg bg-civic" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-xl border border-line bg-white p-1 dark:bg-slate-800" role="group" aria-label="Mode tampilan peta">
            {([
              ['split', 'Keduanya'],
              ['3d', '3D'],
              ['map', 'Peta Vektor'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={view === k}
                onClick={() => setView(k)}
                className={`relative cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-colors ${view === k ? 'text-white' : 'text-muted hover:text-navy'}`}
              >
                {view === k && (
                  <motion.span layoutId={`${layoutPrefix}-view`} className="absolute inset-0 rounded-lg bg-[#172b4d] dark:bg-civic" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className={`grid gap-4 ${view === 'split' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {(view === 'split' || view === '3d') && (
          <Suspense fallback={<div className="grid h-[330px] place-items-center rounded-3xl border border-line bg-haze text-sm text-muted">Memuat miniatur 3D Kota Palu…</div>}>
            <PaluTwin3D reports={reports} selectedId={selected?.id ?? null} onSelect={onSelect} preset={preset} className="h-[330px] w-full" />
          </Suspense>
        )}
        {(view === 'split' || view === 'map') && (
          <ReportMap reports={reports} selectedId={selected?.id ?? null} onSelect={onSelect} className="z-0 h-[330px] w-full !rounded-3xl" />
        )}
      </div>

      <AnimatePresence mode="wait">
        {selected && (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-cloud/70 px-5 py-3.5 dark:bg-slate-800/70"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-civic">{selected.code}</span>
                <StatusBadge status={selected.status} />
                <span className="text-xs text-muted">{selected.area} · {fmt(selected.createdAt)}</span>
              </div>
              <p className="mt-1 truncate font-semibold text-navy">{selected.title}</p>
            </div>
            <Link to={`${detailBase}/${selected.id}`} className="text-sm font-semibold text-civic hover:underline">
              Lihat detail &amp; riwayat →
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  )
}
