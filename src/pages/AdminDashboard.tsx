import { Suspense, lazy, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  RefreshCcw,
  Wrench,
} from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { Panel } from '../components/dashboard/Panel'
import { TwinSection } from '../components/dashboard/TwinSection'
import { CountUp } from '../components/fx'
import type { CameraPreset } from '../components/twin3d/geometry'
import { PriorityBadge, StatusBadge, btnGhost, btnPrimary } from '../components/ui'
import { statusHex, type Status } from '../data'
import { fmt, useReportsFeed, type Report } from '../lib/store'

const CivicBeacon3D = lazy(() =>
  import('../components/dashboard/CivicBeacon3D').then((m) => ({ default: m.CivicBeacon3D })),
)

const HANDLING: Status[] = ['Dalam Koordinasi', 'Dalam Penanganan']

export default function AdminDashboard() {
  const rootRef = useRef<HTMLDivElement>(null)
  const { reports, loading, reload } = useReportsFeed('admin', true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [preset, setPreset] = useState<CameraPreset>('overview')
  const [toast, setToast] = useState('')

  useLayoutEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from('.adm-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
    }, rootRef)
    return () => ctx.revert()
  }, [])

  const selected = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null

  const pickReport = (r: Report) => {
    setSelectedId(r.id)
    setPreset('focus')
  }

  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await reload()
      setToast('Data antrean admin disegarkan dari server.')
      window.setTimeout(() => setToast(''), 3000)
    } finally {
      setRefreshing(false)
    }
  }

  const stats = useMemo(() => {
    const total = reports.length
    const waiting = reports.filter((r) => r.status === 'Menunggu Verifikasi').length
    const verified = reports.filter((r) => r.status === 'Terverifikasi').length
    const handling = reports.filter((r) => HANDLING.includes(r.status)).length
    const done = reports.filter((r) => r.status === 'Selesai').length
    return { total, waiting, verified, handling, done }
  }, [reports])

  const triageList = useMemo(() => {
    return [...reports]
      .filter((r) => r.status === 'Menunggu Verifikasi' || r.priority === 'Tinggi')
      .slice(0, 4)
  }, [reports])

  const beaconColor = selected ? statusHex[selected.status] : '#be123c'

  return (
    <DashboardShell
      role="admin"
      title="Pusat Kendali Verifikasi"
      subtitle="Periksa antrean laporan baru, tetapkan prioritas, dan dokumentasikan tindak lanjut unit terkait."
      headerActions={
        <>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className={`${btnGhost} !px-4 !py-2.5 text-sm`}
          >
            {refreshing ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <RefreshCcw className="size-4" aria-hidden="true" />
            )}
            {refreshing ? 'Menyegarkan...' : 'Segarkan Data'}
          </button>
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
            <Link to="/admin/reports" className={`${btnPrimary} !px-5 !py-2.5 text-sm`}>
              <ClipboardCheck className="size-4" aria-hidden="true" />
              Buka Meja Verifikasi
            </Link>
          </motion.div>
        </>
      }
    >
      <div ref={rootRef} className="space-y-8">
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-bold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            {toast}
          </motion.div>
        )}

        {/* Bagian 1: Fokus Tindakan Admin + Diorama Arsitektural 3D */}
        <section
          aria-label="Fokus operasional admin dan diorama 3D"
          className="adm-stagger grid items-stretch gap-6 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-100/90 px-3 py-1 text-xs font-extrabold text-orange-950 dark:bg-orange-950/70 dark:text-orange-200">
                <AlertTriangle className="size-3.5 text-coral" aria-hidden="true" />
                Antrean Prioritas Hari Ini
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
                {stats.waiting} laporan baru menunggu verifikasi awal.
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-muted">
                Periksa kejelasan foto dan titik lokasi sebelum meneruskan koordinasi ke dinas terkait.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/admin/reports?status=Menunggu+Verifikasi"
                className="inline-flex min-h-11 items-center rounded-xl bg-coral px-5 py-2.5 text-sm font-bold text-white shadow-warm transition-transform hover:-translate-y-0.5"
              >
                Proses Antrean Baru
              </Link>
              <Link to="/admin/statistics" className={`${btnGhost} !px-4 !py-2.5 text-sm`}>
                <BarChart3 className="size-4 text-civic" aria-hidden="true" />
                Lihat Analitik
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <Suspense
              fallback={
                <div role="status" aria-label="Memuat maket konsol 3D" className="flex h-72 flex-col justify-between rounded-2xl border border-line bg-haze/70 p-5 sm:h-80 lg:h-full lg:min-h-[280px] dark:bg-slate-800/70">
                  <div className="h-4 w-40 animate-pulse rounded-full bg-white/70 dark:bg-slate-700" />
                  <div className="mx-auto h-36 w-52 animate-pulse rounded-2xl bg-white/60 dark:bg-slate-700" />
                  <div className="flex gap-2">
                    <div className="h-8 w-20 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                    <div className="h-8 w-20 animate-pulse rounded-xl bg-white/70 dark:bg-slate-700" />
                  </div>
                </div>
              }
            >
              <CivicBeacon3D
                mode="admin"
                accentColor={beaconColor}
                reports={triageList.length > 0 ? triageList : reports}
                selectedReportId={selected?.id ?? null}
                onSelectReport={pickReport}
                caption={selected ? `Fokus titik: ${selected.code}` : 'Maket Isometrik Kota & Teluk Palu'}
                className="h-72 w-full sm:h-80 lg:h-full lg:min-h-[280px]"
              />
            </Suspense>
          </div>
        </section>

        {/* Bagian 2: Empat Kartu Metrik Lapang */}
        <dl aria-label="Metrik laporan admin" className="adm-stagger grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Laporan', val: stats.total, note: 'Simulasi Kota Palu', icon: null, cls: 'text-navy' },
            { label: 'Terverifikasi', val: stats.verified, note: 'Siap dikoordinasikan', icon: Clock, cls: 'text-civic' },
            { label: 'Dalam Penanganan', val: stats.handling, note: 'Koordinasi & lapangan', icon: Wrench, cls: 'text-amber-deep' },
            { label: 'Selesai', val: stats.done, note: 'Bukti terverifikasi', icon: CheckCircle2, cls: 'text-progress-deep' },
          ].map((m) => {
            const Icon = m.icon
            return (
              <motion.div
                key={m.label}
                whileHover={{ y: -3 }}
                className="rounded-2xl border border-line border-b-2 border-b-slate-300/90 bg-white p-5 shadow-soft transition-shadow hover:shadow-lift dark:border-slate-800 dark:border-b-slate-950 dark:bg-slate-900"
              >
                <dt className="flex items-center justify-between text-xs font-bold text-muted">
                  <span>{m.label}</span>
                  {Icon && <Icon className="size-4" aria-hidden="true" />}
                </dt>
                <dd className={`mt-2 font-display text-3xl font-extrabold tabular-nums sm:text-4xl ${m.cls}`}>
                  {loading && reports.length === 0 ? (
                    <span className="inline-block h-9 w-16 animate-pulse rounded-xl bg-line dark:bg-slate-800" />
                  ) : (
                    <CountUp to={m.val} />
                  )}
                </dd>
                <span className="mt-1 block text-xs text-muted">{m.note}</span>
              </motion.div>
            )
          })}
        </dl>

        {/* Bagian 3: Pemantauan Spasial 3D & Peta 2D */}
        <div className="adm-stagger">
          <TwinSection
            title="Pemantauan Spasial Kota Palu"
            subtitle="Klik pin pada miniatur 3D atau peta 2D untuk memilih laporan"
            reports={reports}
            selected={selected}
            onSelect={pickReport}
            preset={preset}
            onPreset={setPreset}
            detailBase="/admin/reports"
            layoutPrefix="admin-overview"
          />
        </div>

        {/* Bagian 4: Antrean Tinjauan Cepat */}
        <Panel
          title="Perlu Tinjauan Segera"
          subtitle="Laporan baru masuk atau berprioritas tinggi"
          accentTop="coral"
          className="adm-stagger"
          aside={
            <Link to="/admin/reports" className="text-xs font-bold text-civic hover:underline">
              Buka semua ({reports.length})
            </Link>
          }
        >
          {loading && reports.length === 0 ? (
            <div role="status" aria-label="Memuat antrean tinjauan segera" className="space-y-3 py-1">
              {[1, 2, 3].map((n) => (
                <div key={n} className="space-y-2 rounded-2xl border border-line bg-cloud/50 p-4 dark:bg-slate-800/50">
                  <div className="flex gap-2">
                    <div className="h-4 w-16 animate-pulse rounded-full bg-line dark:bg-slate-700" />
                    <div className="h-4 w-28 animate-pulse rounded-full bg-line dark:bg-slate-700" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded-lg bg-line dark:bg-slate-700" />
                  <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/80 dark:bg-slate-700" />
                </div>
              ))}
            </div>
          ) : triageList.length ? (
            <ul className="space-y-3" aria-label="Antrean perlu tinjauan segera">
              {triageList.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col gap-3.5 rounded-2xl border border-line/80 bg-cloud/35 p-4 dark:border-slate-800 dark:bg-slate-900/50 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className="mt-1 h-10 w-1.5 shrink-0 rounded-full"
                      style={{ background: statusHex[r.status] }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="font-display text-[15px] font-bold leading-snug text-navy">{r.title}</p>
                        <span className="shrink-0 text-xs font-semibold text-muted tabular-nums">
                          {fmt(r.createdAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                        <strong className="font-extrabold text-civic tabular-nums">{r.code}</strong>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-navy">{r.area}</span>
                        <span aria-hidden="true">·</span>
                        <span>{r.category}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <StatusBadge status={r.status} />
                        <PriorityBadge priority={r.priority} />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 md:flex md:shrink-0 md:items-center">
                    <button
                      type="button"
                      onClick={() => pickReport(r)}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-navy transition-colors hover:border-civic hover:text-civic md:min-h-10 dark:bg-slate-800"
                    >
                      Sorot Peta
                    </button>
                    <Link
                      to={`/admin/reports?select=${r.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-civic px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-civic-deep md:min-h-10"
                    >
                      Verifikasi
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted">Tidak ada antrean mendesak.</p>
          )}
        </Panel>
      </div>
    </DashboardShell>
  )
}
