import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Moon,
  RefreshCcw,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { AdminQueueTable } from '../components/dashboard/AdminQueueTable'
import { AdminActionPanel } from '../components/dashboard/AdminActionPanel'
import { InflowChart } from '../components/dashboard/InflowChart'
import { StatusMixChart } from '../components/dashboard/StatusMixChart'
import { CategoryRankChart } from '../components/dashboard/CategoryRankChart'
import { AreaDistributionChart } from '../components/dashboard/AreaDistributionChart'
import { Panel } from '../components/dashboard/Panel'
import { CategoryIsoArt, EmptyCityArt } from '../components/dashboard/CivicIllustrations'
import { CountUp } from '../components/fx'
import { btnGhost, inputCls } from '../components/ui'
import {
  allPriorities,
  allStatuses,
  categories,
  regions,
  type Priority,
  type Status,
} from '../data'
import { useTheme } from '../lib/theme'
import { usePreferences } from '../lib/preferences'
import {
  fetchCategoriesApi,
  fetchSettingsApi,
  runRetentionCleanupApi,
  updateCategoryApi,
  updateSettingsApi,
  useReportsFeed,
  type CategoryRecord,
  type Report,
} from '../lib/store'

/** Halaman /admin/reports: Meja manajemen & verifikasi laporan lengkap (FR-08, FR-09, FR-10). */
export function AdminReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { reports, loading, reload } = useReportsFeed('admin', true)

  const [q, setQ] = useState('')
  const [areaFilter, setAreaFilter] = useState('ALL')
  const [catFilter, setCatFilter] = useState(() => searchParams.get('category') ?? 'ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | Status>(
    () => (searchParams.get('status') as Status) || 'ALL',
  )
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'UNSET' | Priority>('ALL')

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return reports.filter((r) => {
      if (areaFilter !== 'ALL' && r.area !== areaFilter) return false
      if (catFilter !== 'ALL' && r.category !== catFilter) return false
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (priorityFilter === 'UNSET' && r.priority) return false
      if (priorityFilter !== 'ALL' && priorityFilter !== 'UNSET' && r.priority !== priorityFilter) return false
      if (needle && !`${r.code} ${r.title} ${r.area} ${r.category}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [reports, q, areaFilter, catFilter, statusFilter, priorityFilter])

  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('select'))

  const selected = filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null

  const resetFilters = () => {
    setQ('')
    setAreaFilter('ALL')
    setCatFilter('ALL')
    setStatusFilter('ALL')
    setPriorityFilter('ALL')
    setSearchParams({})
  }

  return (
    <DashboardShell
      role="admin"
      title="Manajemen & Verifikasi Laporan"
      subtitle="Saring laporan warga menurut kecamatan, kategori, status, dan tingkat prioritas, lalu perbarui tindak lanjut."
      headerActions={
        (q || areaFilter !== 'ALL' || catFilter !== 'ALL' || statusFilter !== 'ALL' || priorityFilter !== 'ALL') ? (
          <button type="button" onClick={resetFilters} className={`${btnGhost} !px-4 !py-2 text-xs`}>
            Reset Penyaring
          </button>
        ) : undefined
      }
    >
      {/* Bar Penyaring Multi-Dimensi */}
      <section
        aria-label="Filter manajemen laporan admin"
        className="mb-6 rounded-2xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-4 xl:col-span-4">
            <label htmlFor="adm-q" className="mb-1 block text-xs font-bold text-muted">
              Cari kode atau lokasi
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="adm-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Mis. LOK-0042 atau Diponegoro"
                className={`${inputCls} pl-10 text-sm`}
              />
            </div>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="adm-area" className="mb-1 block text-xs font-bold text-muted">
              Kecamatan
            </label>
            <select
              id="adm-area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua Kecamatan</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="adm-cat-f" className="mb-1 block text-xs font-bold text-muted">
              Kategori
            </label>
            <select
              id="adm-cat-f"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="adm-st-f" className="mb-1 block text-xs font-bold text-muted">
              Status
            </label>
            <select
              id="adm-st-f"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Status)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua Status</option>
              {allStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="adm-pr-f" className="mb-1 block text-xs font-bold text-muted">
              Prioritas
            </label>
            <select
              id="adm-pr-f"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | 'UNSET' | Priority)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="UNSET">Belum ditetapkan</option>
              {allPriorities.map((p) => (
                <option key={p} value={p}>
                  Prioritas {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        {loading && reports.length === 0 ? (
          <>
            <div role="status" aria-label="Memuat antrean laporan admin" className="space-y-3 rounded-2xl border border-line bg-white p-5 xl:col-span-7 dark:bg-slate-900">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="space-y-2 rounded-2xl border border-line bg-cloud/50 p-4 dark:bg-slate-800/50">
                  <div className="flex gap-2">
                    <div className="h-4 w-20 animate-pulse rounded-full bg-line dark:bg-slate-700" />
                    <div className="h-4 w-28 animate-pulse rounded-full bg-line dark:bg-slate-700" />
                  </div>
                  <div className="h-4 w-3/4 animate-pulse rounded-lg bg-line dark:bg-slate-700" />
                  <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/80 dark:bg-slate-700" />
                </div>
              ))}
            </div>
            <div role="status" aria-label="Memuat panel aksi admin" className="space-y-4 rounded-2xl border border-line bg-white p-5 xl:col-span-5 dark:bg-slate-900">
              <div className="h-5 w-40 animate-pulse rounded-lg bg-line dark:bg-slate-800" />
              <div className="h-24 animate-pulse rounded-2xl bg-line/80 dark:bg-slate-800" />
              <div className="h-36 animate-pulse rounded-2xl bg-line/70 dark:bg-slate-800" />
            </div>
          </>
        ) : (
          <>
            <AdminQueueTable
              reports={filtered}
              selectedId={selected?.id ?? null}
              onSelect={(r) => setSelectedId(r.id)}
              onResetFilters={resetFilters}
            />
            <AdminActionPanel
              selected={selected}
              allReports={reports}
              onUpdated={() => void reload()}
            />
          </>
        )}
      </div>
    </DashboardShell>
  )
}

/** Halaman /admin/statistics: Statistik & sebaran laporan (FR-07 & FR-11). */
export function AdminStatisticsPage() {
  const { reports, loading } = useReportsFeed('admin', true)
  const [selectedArea, setSelectedArea] = useState<string | null>(null)

  const scoped = useMemo(
    () => (selectedArea ? reports.filter((r) => r.area === selectedArea) : reports),
    [reports, selectedArea],
  )

  const summary = useMemo(() => {
    const total = scoped.length
    const waiting = scoped.filter((r) => r.status === 'Menunggu Verifikasi').length
    const active = scoped.filter((r) =>
      ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status),
    ).length
    const done = scoped.filter((r) => r.status === 'Selesai').length
    const rate = total ? Math.round((done / total) * 100) : 0
    return { total, waiting, active, done, rate }
  }, [scoped])

  const regionTable = useMemo(() => {
    return regions.map((reg) => {
      const subset = reports.filter((r) => r.area === reg)
      return {
        region: reg,
        total: subset.length,
        waiting: subset.filter((r) => r.status === 'Menunggu Verifikasi').length,
        active: subset.filter((r) =>
          ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status),
        ).length,
        done: subset.filter((r) => r.status === 'Selesai').length,
      }
    })
  }, [reports])

  return (
    <DashboardShell
      role="admin"
      title="Analitik & Sebaran Laporan"
      subtitle="Ringkasan tren harian, proporsi verifikasi, serta distribusi masalah per kategori dan kecamatan di Kota Palu."
      headerActions={
        selectedArea ? (
          <button
            type="button"
            onClick={() => setSelectedArea(null)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-civic/35 bg-haze px-3.5 py-2 text-xs font-bold text-civic transition-colors hover:bg-civic hover:text-white dark:bg-blue-950/60"
          >
            <MapPin className="size-3.5" aria-hidden="true" />
            <span>Filter: {selectedArea}</span>
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : undefined
      }
    >
      {/* Ringkasan Eksekutif 4 Metrik dengan CountUp */}
      <section aria-label="Ringkasan metrik analitik" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total Laporan Tercatat',
            value: summary.total,
            suffix: '',
            hint: selectedArea ? `Khusus Kecamatan ${selectedArea}` : 'Seluruh Kota Palu',
            icon: Activity,
            accent: 'text-civic',
            badgeBg: 'bg-haze text-civic dark:bg-blue-950/70 dark:text-blue-200',
          },
          {
            label: 'Baru Masuk (Menunggu)',
            value: summary.waiting,
            suffix: '',
            hint: 'Belum diverifikasi admin',
            icon: Clock3,
            accent: 'text-amber-700 dark:text-amber-300',
            badgeBg: 'bg-amber-100/80 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
          },
          {
            label: 'Diverifikasi & Diproses',
            value: summary.active,
            suffix: '',
            hint: 'Koordinasi & penanganan aktif',
            icon: AlertCircle,
            accent: 'text-coral',
            badgeBg: 'bg-orange-100/80 text-coral dark:bg-orange-950/70 dark:text-orange-200',
          },
          {
            label: 'Tingkat Penyelesaian',
            value: summary.rate,
            suffix: '%',
            hint: `${summary.done} laporan berstatus Selesai`,
            icon: CheckCircle2,
            accent: 'text-progress-deep',
            badgeBg: 'bg-emerald-100/80 text-progress-deep dark:bg-emerald-950/70 dark:text-emerald-200',
          },
        ].map((cardItem, idx) => {
          const Icon = cardItem.icon
          return (
            <motion.div
              key={cardItem.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-3xl border border-line bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-muted">{cardItem.label}</span>
                <span className={`grid size-8 place-items-center rounded-xl ${cardItem.badgeBg}`}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </div>
              <p className={`mt-3 font-display text-3xl font-extrabold tracking-tight tabular-nums ${cardItem.accent}`}>
                {loading && reports.length === 0 ? (
                  <span className="inline-block h-9 w-16 animate-pulse rounded-xl bg-line dark:bg-slate-800" />
                ) : (
                  <>
                    <CountUp to={cardItem.value} />
                    {cardItem.suffix}
                  </>
                )}
              </p>
              <p className="mt-1 text-xs font-medium text-muted">{cardItem.hint}</p>
            </motion.div>
          )
        })}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <InflowChart items={scoped} regionLabel={selectedArea ?? undefined} />
        <StatusMixChart items={scoped} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <CategoryRankChart items={scoped} />
        <AreaDistributionChart
          items={reports}
          selectedArea={selectedArea}
          onSelectArea={setSelectedArea}
        />
      </div>

      <Panel
        title="Rekapitulasi Status per Kecamatan (Alternatif Tekstual Grafik)"
        subtitle="Klik baris kecamatan untuk memfokuskan seluruh grafik di atas ke wilayah tersebut"
        className="mt-6"
        aside={
          <span className="text-[11px] font-semibold text-muted">
            Simulasi Kota Palu
          </span>
        }
      >
        <ul className="space-y-3 md:hidden" aria-label="Rekapitulasi status per kecamatan">
          {regionTable.map((row) => {
            const isSelected = selectedArea === row.region
            return (
              <li key={row.region}>
                <button
                  type="button"
                  onClick={() => setSelectedArea(isSelected ? null : row.region)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-civic bg-haze/70 dark:bg-blue-950/40'
                      : 'border-line bg-cloud/40 hover:border-civic/40 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-extrabold text-navy">{row.region}</span>
                    <span className="text-xs font-extrabold text-civic tabular-nums">{row.total} total</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded-lg bg-white/80 px-2 py-1 dark:bg-slate-900">
                      <span className="block text-muted">Masuk</span>
                      <strong className="text-amber-800 tabular-nums dark:text-amber-300">{row.waiting}</strong>
                    </div>
                    <div className="rounded-lg bg-white/80 px-2 py-1 dark:bg-slate-900">
                      <span className="block text-muted">Proses</span>
                      <strong className="text-civic tabular-nums dark:text-blue-300">{row.active}</strong>
                    </div>
                    <div className="rounded-lg bg-white/80 px-2 py-1 dark:bg-slate-900">
                      <span className="block text-muted">Selesai</span>
                      <strong className="text-progress-deep tabular-nums">{row.done}</strong>
                    </div>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs font-bold text-muted">
              <tr>
                <th className="pb-3 pr-3">Kecamatan</th>
                <th className="pb-3 pr-3 text-right">Total</th>
                <th className="pb-3 pr-3 text-right">Baru Masuk</th>
                <th className="pb-3 pr-3 text-right">Diverifikasi / Diproses</th>
                <th className="pb-3 pr-4 text-right">Selesai</th>
                <th className="hidden pb-3 sm:table-cell">Proporsi Penanganan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {regionTable.map((row, idx) => {
                const isSelected = selectedArea === row.region
                const rowTotal = Math.max(row.total, 1)
                const donePct = (row.done / rowTotal) * 100
                const activePct = (row.active / rowTotal) * 100
                const waitPct = Math.max(0, 100 - donePct - activePct)

                return (
                  <motion.tr
                    key={row.region}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.03 }}
                    onClick={() => setSelectedArea(isSelected ? null : row.region)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-haze/70 dark:bg-blue-950/40'
                        : 'hover:bg-cloud/60 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-3 pr-3 font-bold text-navy">
                      <span className="inline-flex items-center gap-2">
                        {isSelected && <span className="size-2 rounded-full bg-civic" aria-hidden="true" />}
                        {row.region}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-navy tabular-nums">{row.total}</td>
                    <td className="py-3 pr-3 text-right text-amber-800 tabular-nums dark:text-amber-300">{row.waiting}</td>
                    <td className="py-3 pr-3 text-right text-civic tabular-nums dark:text-blue-300">{row.active}</td>
                    <td className="py-3 pr-4 text-right font-bold text-progress-deep tabular-nums">{row.done}</td>
                    <td className="hidden w-44 py-3 sm:table-cell">
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-haze dark:bg-slate-800" aria-hidden="true">
                        {row.total > 0 && (
                          <>
                            <span style={{ width: `${donePct}%` }} className="h-full bg-progress" />
                            <span style={{ width: `${activePct}%` }} className="h-full bg-civic" />
                            <span style={{ width: `${waitPct}%` }} className="h-full bg-amber-500" />
                          </>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </DashboardShell>
  )
}

/** Halaman /admin/categories: Pengelolaan 7 kategori & dukungan AI Computer Vision (PRD Bagian 7 & FR-03). */
export function AdminCategoriesPage() {
  const { reports } = useReportsFeed('admin', true)
  const [catRows, setCatRows] = useState<CategoryRecord[]>([])
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [catAlert, setCatAlert] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    fetchCategoriesApi(true)
      .then(setCatRows)
      .catch(() => setCatRows([]))
  }, [])

  const toggleAi = async (cat: CategoryRecord) => {
    setTogglingId(cat.id)
    setCatAlert(null)
    try {
      const updated = await updateCategoryApi(cat.id, { is_ai_supported: !cat.isAiSupported })
      setCatRows((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setCatAlert({
        tone: 'ok',
        text: `Mode kategori "${updated.name}" diubah ke ${updated.isAiSupported ? 'Saran Awal AI' : 'Kategori Manual'}.`,
      })
    } catch (e) {
      setCatAlert({
        tone: 'err',
        text: e instanceof Error ? e.message : 'Gagal memperbarui mode dukungan AI kategori.',
      })
    } finally {
      setTogglingId(null)
    }
  }

  const displayList = catRows.length
    ? catRows.map((c) => {
        const meta = categories.find((m) => m.name === c.name)
        return { ...c, unit: meta?.unit ?? 'Unit Koordinasi Kota Palu' }
      })
    : categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        isAiSupported: c.ai,
        isActive: true,
        unit: c.unit,
      }))

  return (
    <DashboardShell
      role="admin"
      title="Kategori Kerusakan & Asisten AI"
      subtitle="Daftar tujuh kategori fasilitas publik beserta cakupan asisten klasifikasi awal berbasis foto."
    >
      <div className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-soft dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-civic">
              <Sparkles className="size-4" aria-hidden="true" />
              Peran AI Computer Vision pada MVP
            </p>
            <h2 className="mt-1 font-display text-lg font-extrabold text-navy">
              AI bertugas memberi rekomendasi awal, bukan memutus validitas laporan
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Tiga kategori utama (jalan rusak, trotoar rusak, dan penumpukan sampah) menjadi fokus rekomendasi awal foto beserta pemeriksaan kecerahan/kontras dasar. Empat kategori lainnya tetap dilaporkan manual dan seluruhnya wajib melalui verifikasi admin.
            </p>
          </div>
          <span className="rounded-xl bg-haze px-3.5 py-2 text-xs font-extrabold text-civic tabular-nums dark:bg-blue-950/60 dark:text-blue-200">
            {displayList.filter((c) => c.isAiSupported).length} Didukung Saran AI · {displayList.filter((c) => !c.isAiSupported).length} Manual
          </span>
        </div>
      </div>

      {catAlert && (
        <div
          role={catAlert.tone === 'err' ? 'alert' : 'status'}
          className={`mb-5 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            catAlert.tone === 'err'
              ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
          }`}
        >
          {catAlert.tone === 'err' ? (
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{catAlert.text}</span>
        </div>
      )}

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {displayList.map((cat) => {
          const count = reports.filter((r) => r.category === cat.name).length
          return (
            <li
              key={cat.id}
              className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-16 w-20 place-items-center rounded-xl border border-line bg-cloud/70 dark:bg-slate-800">
                    <CategoryIsoArt categoryName={cat.name} className="h-14 w-18" />
                  </div>
                  <span className="rounded-lg bg-cloud px-2.5 py-1 font-display text-xs font-extrabold text-navy tabular-nums dark:bg-slate-800">
                    {count} laporan
                  </span>
                </div>

                <h3 className="mt-4 font-display text-base font-extrabold leading-snug text-navy">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{cat.description}</p>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-line/80 pt-3.5 text-xs">
                <div>
                  <span className="block text-[11px] font-bold text-muted">Unit Koordinasi Utama:</span>
                  <span className="font-semibold text-navy">{cat.unit}</span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {catRows.length > 0 ? (
                    <button
                      type="button"
                      disabled={togglingId !== null}
                      onClick={() => void toggleAi(cat)}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold disabled:opacity-60 sm:min-h-7 sm:px-2.5 sm:py-0.5 sm:text-[11px] ${
                        cat.isAiSupported
                          ? 'border-emerald-300/80 bg-emerald-100 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200'
                          : 'border-line bg-cloud text-muted dark:bg-slate-800'
                      }`}
                    >
                      {togglingId === cat.id && <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                      {togglingId === cat.id ? 'Menyimpan...' : cat.isAiSupported ? 'Saran Awal AI' : 'Kategori Manual'}
                    </button>
                  ) : cat.isAiSupported ? (
                    <span className="rounded-full border border-emerald-300/80 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200">
                      Saran Awal AI
                    </span>
                  ) : (
                    <span className="rounded-full border border-line bg-cloud px-2.5 py-0.5 text-[11px] font-semibold text-muted dark:bg-slate-800">
                      Kategori Manual
                    </span>
                  )}
                  <Link
                    to={`/admin/reports?category=${encodeURIComponent(cat.name)}`}
                    className="font-bold text-civic hover:underline"
                  >
                    Lihat Antrean
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </DashboardShell>
  )
}

/** Halaman /admin/settings: Pengaturan server, retensi data (NFR 12.3), dan simulasi UI States. */
export function AdminSettingsPage() {
  const { theme, toggle } = useTheme()
  const { prefs, updatePreferences } = usePreferences()
  const [previewState, setPreviewState] = useState<'normal' | 'empty' | 'loading' | 'error'>('normal')
  const [aiEnabled, setAiEnabled] = useState(true)
  const [autoApprove, setAutoApprove] = useState(false)
  const [retentionDays, setRetentionDays] = useState('365')
  const [savingSettings, setSavingSettings] = useState(false)
  const [runningRetention, setRunningRetention] = useState(false)
  const [statusBanner, setStatusBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    fetchSettingsApi()
      .then((s) => {
        if (s.ai_enabled !== undefined) setAiEnabled(s.ai_enabled === 'true')
        if (s.auto_approve_initial_images !== undefined) setAutoApprove(s.auto_approve_initial_images === 'true')
        if (s.retention_days) setRetentionDays(s.retention_days)
      })
      .catch(() => {
        /* abaikan bila belum tersedia */
      })
  }, [])

  const saveSettings = async () => {
    setSavingSettings(true)
    setStatusBanner(null)
    try {
      await updateSettingsApi({
        ai_enabled: String(aiEnabled),
        auto_approve_initial_images: String(autoApprove),
        retention_days: retentionDays,
      })
      setStatusBanner({ tone: 'ok', text: 'Pengaturan konsol disimpan ke server.' })
    } catch (e) {
      setStatusBanner({ tone: 'err', text: e instanceof Error ? e.message : 'Gagal menyimpan pengaturan.' })
    } finally {
      setSavingSettings(false)
    }
  }

  const runRetention = async () => {
    setRunningRetention(true)
    setStatusBanner(null)
    try {
      const res = await runRetentionCleanupApi(Number(retentionDays) || 365)
      setStatusBanner({
        tone: 'ok',
        text: `Pembersihan retensi selesai: ${res.deleted_reports} laporan kedaluwarsa & ${res.deleted_files} file dihapus.`,
      })
    } catch (e) {
      setStatusBanner({ tone: 'err', text: e instanceof Error ? e.message : 'Gagal menjalankan retensi.' })
    } finally {
      setRunningRetention(false)
    }
  }

  return (
    <DashboardShell
      role="admin"
      title="Pengaturan Konsol Admin"
      subtitle="Atur tema tampilan operator, tinjau panduan verifikasi, dan kelola data simulasi demonstrasi."
    >
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-6">
          <Panel title="Tema & Pengelolaan Data Simulasi" accentTop="civic">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-sm font-bold text-navy">Mode Warna Konsol</p>
                <p className="text-xs text-muted">
                  Mode aktif: {theme === 'dark' ? 'Gelap' : 'Terang'}. Seluruh komponen diuji pada kedua tema.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = theme === 'dark' ? 'Terang' : 'Gelap'
                  toggle()
                  setStatusBanner({ tone: 'ok', text: `Mode warna konsol diubah ke ${next}.` })
                }}
                className={`${btnGhost} !px-4 !py-2.5 text-xs`}
              >
                {theme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
                Ubah ke {theme === 'dark' ? 'Terang' : 'Gelap'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4">
              <div>
                <p className="text-sm font-bold text-navy">Notifikasi Antrean (On / Off)</p>
                <p className="text-xs text-muted">
                  {prefs.notificationsEnabled
                    ? 'Aktif: lencana jumlah laporan menunggu verifikasi tampil di ikon lonceng.'
                    : 'Nonaktif: lencana notifikasi pada bilah atas disembunyikan.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.notificationsEnabled}
                onClick={() => {
                  const next = !prefs.notificationsEnabled
                  updatePreferences({ notificationsEnabled: next })
                  setStatusBanner({ tone: 'ok', text: next ? 'Notifikasi antrean diaktifkan.' : 'Notifikasi antrean dinonaktifkan.' })
                }}
                className={`${btnGhost} !px-4 !py-2.5 text-xs`}
              >
                {prefs.notificationsEnabled ? 'Notifikasi Aktif' : 'Notifikasi Nonaktif'}
              </button>
            </div>

            <div className="space-y-3 pt-4 text-xs">
              <p className="text-sm font-bold text-navy">Pengaturan AI, Moderasi &amp; Retensi (Server)</p>
              <label className="flex items-center gap-2 font-semibold text-navy">
                <input type="checkbox" checked={aiEnabled} onChange={(e) => setAiEnabled(e.target.checked)} className="size-4 accent-civic" />
                Aktifkan layanan rekomendasi AI saat laporan masuk
              </label>
              <label className="flex items-center gap-2 font-semibold text-navy">
                <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} className="size-4 accent-civic" />
                Setujui otomatis foto awal warga (jika dimatikan, wajib moderasi admin)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="ret-days" className="font-semibold text-navy">Masa retensi (hari):</label>
                <input id="ret-days" type="number" min={1} value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} className={`${inputCls} !w-28 !py-1.5 text-xs`} />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingSettings || runningRetention}
                  onClick={() => void saveSettings()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-civic px-4 py-2 font-bold text-white disabled:opacity-60 sm:min-h-10"
                >
                  {savingSettings && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Server'}
                </button>
                <button
                  type="button"
                  disabled={savingSettings || runningRetention}
                  onClick={() => void runRetention()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 font-bold text-orange-950 hover:bg-coral hover:text-white disabled:opacity-60 sm:min-h-10 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200"
                >
                  {runningRetention ? (
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <RefreshCcw className="size-4" aria-hidden="true" />
                  )}
                  {runningRetention ? 'Membersihkan...' : 'Jalankan Pembersihan Retensi'}
                </button>
              </div>
              {statusBanner && (
                <p
                  role={statusBanner.tone === 'err' ? 'alert' : 'status'}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold ${
                    statusBanner.tone === 'err'
                      ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  }`}
                >
                  {statusBanner.tone === 'err' ? (
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  {statusBanner.text}
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Standar Operasional Verifikasi" accentTop="amber">
            <ol className="space-y-2.5 text-xs leading-relaxed text-navy">
              <li className="rounded-xl bg-cloud/70 p-3 dark:bg-slate-800/70">
                <strong className="font-bold">1. Verifikasi Awal:</strong> Pastikan objek foto relevan, tidak mengandung data pribadi sensitif, dan lokasi berada di ruang publik.
              </li>
              <li className="rounded-xl bg-cloud/70 p-3 dark:bg-slate-800/70">
                <strong className="font-bold">2. Dalam Koordinasi vs Dalam Penanganan:</strong> Gunakan Dalam Koordinasi saat pesan baru diteruskan. Pindahkan ke Dalam Penanganan hanya sesudah unit terkait memberi konfirmasi tindakan.
              </li>
              <li className="rounded-xl bg-cloud/70 p-3 dark:bg-slate-800/70">
                <strong className="font-bold">3. Bukti Penyelesaian:</strong> Status Selesai wajib menyertakan keterangan sumber konfirmasi atau foto sebelum/sesudah yang telah diperiksa.
              </li>
            </ol>
          </Panel>
        </div>

        {/* Simulator 3 State Data (Empty, Loading, Error) untuk pengujian ketahanan antarmuka (R-27) */}
        <Panel
          title="Pratinjau Ketahanan Status Antarmuka"
          subtitle="Uji tampilan saat data sedang dimuat, kosong, atau mengalami gangguan penyimpanan"
          accentTop="coral"
          className="min-w-0 xl:col-span-6"
        >
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Pilih kondisi antarmuka">
            {([
              ['normal', 'Kondisi Normal'],
              ['loading', 'Sedang Memuat'],
              ['empty', 'Data Kosong'],
              ['error', 'Gangguan Akses'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={previewState === key}
                onClick={() => setPreviewState(key)}
                className={`min-h-11 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-10 ${
                  previewState === key
                    ? 'border-civic bg-civic text-white'
                    : 'border-line bg-cloud/60 text-navy hover:border-civic dark:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-line bg-cloud/40 p-5 dark:bg-slate-800/40">
            {previewState === 'normal' && (
              <div className="space-y-2 text-xs">
                <p className="inline-flex items-center gap-1.5 font-bold text-progress-deep">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Penyimpanan lokal aktif &amp; sinkron
                </p>
                <p className="leading-relaxed text-muted">
                  Seluruh komponen tabel antrean, peta 2D, dan diorama 3D menerima pembaruan status secara langsung tanpa memuat ulang halaman.
                </p>
              </div>
            )}

            {previewState === 'loading' && (
              <div role="status" className="space-y-3">
                <p className="text-xs font-bold text-navy">Memuat antrean verifikasi Kota Palu...</p>
                <div className="h-12 animate-pulse rounded-xl bg-line/80" />
                <div className="h-12 animate-pulse rounded-xl bg-line/60" />
              </div>
            )}

            {previewState === 'empty' && (
              <div className="text-center">
                <EmptyCityArt className="mx-auto h-24 w-36" />
                <p className="mt-2 font-display text-sm font-bold text-navy">Belum ada laporan pada antrean ini</p>
                <p className="mt-1 text-xs text-muted">
                  Semua laporan yang masuk telah selesai diverifikasi atau belum ada kiriman baru hari ini.
                </p>
              </div>
            )}

            {previewState === 'error' && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <AlertCircle className="size-4" aria-hidden="true" />
                  Gagal memuat daftar laporan dari penyimpanan
                </p>
                <p className="mt-1 leading-relaxed">
                  Periksa izin penyimpanan browser atau pulihkan data simulasi untuk mencoba kembali.
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewState('normal')}
                  className="mt-3 rounded-lg bg-red-800 px-3 py-1.5 font-bold text-white"
                >
                  Coba Lagi
                </button>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </DashboardShell>
  )
}
