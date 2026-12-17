import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  FilePlus2,
  LayoutGrid,
  List,
  Loader2,
  Moon,
  Phone,
  Search,
  ShieldAlert,
  Sun,
  UserCheck,
} from 'lucide-react'
import { DashboardShell } from '../components/dashboard/DashboardShell'
import { Panel } from '../components/dashboard/Panel'
import { TwinSection } from '../components/dashboard/TwinSection'
import { CategoryIsoArt, EmptyCityArt } from '../components/dashboard/CivicIllustrations'
import type { CameraPreset } from '../components/twin3d/geometry'
import { AuthImg, PriorityBadge, StatusBadge, btnGhost, btnPrimary, inputCls } from '../components/ui'
import { allStatuses, categories, regions, type Status } from '../data'
import { useAuth } from '../lib/auth'
import { usePreferences } from '../lib/preferences'
import { useTheme } from '../lib/theme'
import {
  fmt,
  fmtDateTime,
  markAllNotificationsRead,
  markNotificationRead,
  useNotificationsFeed,
  useReportsFeed,
  type Report,
  type Visibility,
} from '../lib/store'

/** Halaman /dashboard/reports: Daftar laporan warga di dalam kerangka navigasi kanan/bawah (FR-05). */
export function CitizenReportsPage() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | Status>('ALL')
  const [catFilter, setCatFilter] = useState('ALL')
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')

  const loc = useLocation()
  const deletedCode = (loc.state as { deletedCode?: string } | null)?.deletedCode
  const { reports: mine, loading: mineLoading } = useReportsFeed('my', Boolean(user))
  const { reports: pub, loading: pubLoading } = useReportsFeed('public', true)
  const [includeSim, setIncludeSim] = useState<boolean>(false)
  const isFeedLoading = (mineLoading && mine.length === 0) || (includeSim && pubLoading && pub.length === 0)

  const baseList = useMemo(() => {
    if (!includeSim) return mine
    const seen = new Set(mine.map((r) => r.id))
    return [...mine, ...pub.filter((r) => !seen.has(r.id))]
  }, [includeSim, mine, pub])
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return baseList.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (catFilter !== 'ALL' && r.category !== catFilter) return false
      if (needle && !`${r.code} ${r.title} ${r.area} ${r.category}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [baseList, q, statusFilter, catFilter])

  return (
    <DashboardShell
      role="citizen"
      title="Laporan Saya"
      subtitle="Cari kode laporan, saring menurut tahap penanganan, dan buka rincian tindak lanjut yang dipublikasikan."
      headerActions={
        <Link to="/dashboard/reports/create" className={`${btnPrimary} !px-4 !py-2.5 text-sm`}>
          <FilePlus2 className="size-4" aria-hidden="true" />
          Buat Laporan Baru
        </Link>
      }
    >
      {deletedCode && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Laporan {deletedCode} berhasil dihapus permanen.</span>
        </div>
      )}

      {/* Kontrol Pencarian, Filter, dan Sumber Data */}
      <section
        aria-label="Penyaring daftar laporan warga"
        className="rounded-2xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <label htmlFor="cit-search" className="mb-1 block text-xs font-bold text-muted">
              Cari judul atau kode laporan
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="cit-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Contoh: LOK-0042 atau Sam Ratulangi"
                className={`${inputCls} pl-10 text-sm`}
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="cit-status" className="mb-1 block text-xs font-bold text-muted">
              Filter status
            </label>
            <select
              id="cit-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Status)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua status ({baseList.length})</option>
              {allStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="cit-cat" className="mb-1 block text-xs font-bold text-muted">
              Filter kategori fasilitas
            </label>
            <select
              id="cit-cat"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-3">
          <label className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-navy">
            <input
              type="checkbox"
              checked={includeSim}
              onChange={(e) => setIncludeSim(e.target.checked)}
              className="size-4 rounded border-line accent-civic"
            />
            <span>
              Sertakan laporan publik &amp; simulasi ({mine.length} milikmu · {pub.length} publik)
            </span>
          </label>

          <div className="inline-flex rounded-xl border border-line bg-cloud/60 p-1 dark:bg-slate-800" role="group" aria-label="Tampilan daftar">
            <button
              type="button"
              aria-pressed={viewMode === 'cards'}
              onClick={() => setViewMode('cards')}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold sm:min-h-8 sm:px-2.5 sm:py-1 ${
                viewMode === 'cards' ? 'bg-white text-civic shadow-sm dark:bg-slate-900' : 'text-muted hover:text-navy'
              }`}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              Kartu
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold sm:min-h-8 sm:px-2.5 sm:py-1 ${
                viewMode === 'table' ? 'bg-white text-civic shadow-sm dark:bg-slate-900' : 'text-muted hover:text-navy'
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
              Tabel
            </button>
          </div>
        </div>
      </section>

      {/* Hasil Daftar Laporan */}
      {isFeedLoading ? (
        <div role="status" aria-label="Memuat daftar laporan" className="mt-6 grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-20 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                <div className="h-5 w-28 animate-pulse rounded-full bg-line dark:bg-slate-800" />
              </div>
              <div className="h-5 w-4/5 animate-pulse rounded-lg bg-line dark:bg-slate-800" />
              <div className="h-3.5 w-full animate-pulse rounded-full bg-line/70 dark:bg-slate-800" />
              <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/70 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-8 text-center shadow-soft dark:bg-slate-900">
          <EmptyCityArt />
          <h2 className="mt-4 font-display text-lg font-extrabold text-navy">
            {!includeSim && mine.length === 0
              ? 'Kamu belum mengirim laporan pribadi'
              : 'Tidak ada laporan yang cocok dengan pencarian'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
            {!includeSim && mine.length === 0
              ? 'Temukan jalan berlubang, lampu jalan padam, atau drainase tersumbat di sekitarmu? Unggah foto dan tandai titiknya agar tercatat.'
              : 'Coba kosongkan kata kunci pencarian, ubah filter status, atau tampilkan contoh data simulasi.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {!includeSim && (
              <button type="button" onClick={() => setIncludeSim(true)} className={`${btnGhost} !px-4 !py-2.5 text-xs`}>
                Lihat Contoh Simulasi Kota Palu
              </button>
            )}
            {(q || statusFilter !== 'ALL' || catFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQ('')
                  setStatusFilter('ALL')
                  setCatFilter('ALL')
                }}
                className={`${btnGhost} !px-4 !py-2.5 text-xs`}
              >
                Reset Filter
              </button>
            )}
            <Link to="/dashboard/reports/create" className={`${btnPrimary} !px-5 !py-2.5 text-xs`}>
              Buat Laporan Pertamamu
            </Link>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((r, i) => (
            <motion.li
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.03 }}
            >
                <Link
                  to={`/dashboard/reports/${r.id}`}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-civic/50 hover:shadow-lift dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      {r.photo ? (
                        <AuthImg
                          src={r.photo}
                          alt={`Foto ${r.title}`}
                          width={96}
                          height={76}
                          loading="lazy"
                          className="h-[76px] w-24 shrink-0 rounded-xl border border-line object-cover"
                        />
                      ) : (
                        <div className="grid h-[76px] w-24 shrink-0 place-items-center rounded-xl border border-line bg-cloud/70 dark:bg-slate-800">
                          <CategoryIsoArt categoryName={r.category} className="h-14 w-20" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-civic/10 px-2 py-0.5 text-xs font-extrabold text-civic tabular-nums dark:bg-civic/20 dark:text-blue-200">
                            {r.code}
                          </span>
                          <StatusBadge status={r.status} />
                          {r.demo && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              Simulasi
                            </span>
                          )}
                        </div>
                        <h2 className="mt-1.5 line-clamp-2 font-display text-base font-bold leading-snug text-navy group-hover:text-civic">
                          {r.title}
                        </h2>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted">{r.description}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-xs text-muted">
                    <span>
                      {r.area} · {fmt(r.createdAt)}
                    </span>
                    <span className="font-bold text-civic group-hover:underline">
                      Lihat riwayat ({r.historyCount ?? r.history.length} catatan)
                    </span>
                  </div>
                </Link>
              </motion.li>
            ))}
        </ul>
      ) : (
        <Panel title="Tabel Laporan Warga" subtitle={`Menampilkan ${filtered.length} laporan`} className="mt-6">
          <ul className="divide-y divide-line md:hidden" aria-label="Daftar laporan warga">
            {filtered.map((r) => (
              <li key={r.id} className="py-3.5 first:pt-0 last:pb-0">
                <Link to={`/dashboard/reports/${r.id}`} className="block space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold text-navy">{r.title}</span>
                    <span className="text-xs font-semibold text-muted tabular-nums">{fmt(r.createdAt)}</span>
                  </div>
                  <p className="text-xs text-muted tabular-nums">
                    {r.code} · {r.area} · {r.category}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={r.status} />
                    <PriorityBadge priority={r.priority} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs font-bold text-muted">
                <tr>
                  <th className="pb-3 pr-3">Kode &amp; Judul</th>
                  <th className="pb-3 pr-3">Kecamatan</th>
                  <th className="pb-3 pr-3">Prioritas</th>
                  <th className="pb-3 pr-3">Status</th>
                  <th className="pb-3 text-right">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-cloud/60 dark:hover:bg-slate-800/50">
                    <td className="py-3.5 pr-3">
                      <Link to={`/dashboard/reports/${r.id}`} className="font-bold text-navy hover:text-civic">
                        {r.title}
                      </Link>
                      <p className="text-xs text-muted tabular-nums">
                        {r.code} · {r.category}
                        {r.demo ? ' · Simulasi' : ''}
                      </p>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-3 text-xs font-medium text-muted">{r.area}</td>
                    <td className="whitespace-nowrap py-3.5 pr-3">
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="whitespace-nowrap py-3.5 text-right text-xs font-semibold text-muted tabular-nums">
                      {fmt(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </DashboardShell>
  )
}

/** Halaman /dashboard/map: Peta sebaran sekitar + Miniatur 3D + Alternatif Daftar (PRD FR-04 & 12.4). */
export function CitizenMapPage() {
  const [area, setArea] = useState('ALL')
  const [cat, setCat] = useState('ALL')
  const [status, setStatus] = useState<'ALL' | Status>('ALL')
  const [preset, setPreset] = useState<CameraPreset>('overview')

  const { reports: allPublic, loading: mapLoading } = useReportsFeed('public', true)
  const publicReports = useMemo(
    () => allPublic.filter((r) => r.visibility !== 'RESTRICTED'),
    [allPublic],
  )

  const filtered = useMemo(() => {
    return publicReports.filter((r) => {
      if (area !== 'ALL' && r.area !== area) return false
      if (cat !== 'ALL' && r.category !== cat) return false
      if (status !== 'ALL' && r.status !== status) return false
      return true
    })
  }, [publicReports, area, cat, status])

  const [selectedId, setSelectedId] = useState<string | null>(() => publicReports[0]?.id ?? null)
  const selected = filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null

  const handleSelect = (r: Report) => {
    setSelectedId(r.id)
    setPreset('focus')
  }

  return (
    <DashboardShell
      role="citizen"
      title="Peta Sebaran Fasilitas Publik"
      subtitle="Pantau laporan warga di sekitar kecamatanmu melalui miniatur 3D Teluk Palu, peta 2D interaktif, atau daftar aksesibel."
      headerActions={
        <Link to="/dashboard/reports/create" className={`${btnPrimary} !px-4 !py-2.5 text-sm`}>
          <FilePlus2 className="size-4" aria-hidden="true" />
          Laporkan Titik Baru
        </Link>
      }
    >
      <section aria-label="Filter peta laporan" className="mb-6 rounded-2xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="map-area" className="mb-1 block text-xs font-bold text-muted">
              Kecamatan
            </label>
            <select id="map-area" value={area} onChange={(e) => setArea(e.target.value)} className={`${inputCls} text-sm`}>
              <option value="ALL">Semua Kecamatan Kota Palu</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="map-cat" className="mb-1 block text-xs font-bold text-muted">
              Kategori kerusakan
            </label>
            <select id="map-cat" value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputCls} text-sm`}>
              <option value="ALL">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="map-st" className="mb-1 block text-xs font-bold text-muted">
              Status penanganan
            </label>
            <select
              id="map-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ALL' | Status)}
              className={`${inputCls} text-sm`}
            >
              <option value="ALL">Semua status</option>
              {allStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <TwinSection
        title="Kembar Spasial & Peta 2D Kota Palu"
        subtitle="Identitas pelapor dan alamat rumah privat tidak ditampilkan demi perlindungan privasi warga (PRD FR-04)"
        reports={filtered}
        selected={selected}
        onSelect={handleSelect}
        preset={preset}
        onPreset={setPreset}
        detailBase="/dashboard/reports"
        layoutPrefix="citizen-map"
      />

      {/* Alternatif daftar untuk aksesibilitas non-peta (PRD FR-04 & 12.4) */}
      <Panel
        title="Daftar Titik Laporan (Alternatif Aksesibel Peta)"
        subtitle="Pilih laporan dari daftar untuk memfokuskan kamera peta atau membuka halaman pelacakan"
        accentTop="civic"
        className="mt-6"
      >
        {mapLoading && allPublic.length === 0 ? (
          <div role="status" aria-label="Memuat daftar titik laporan" className="grid gap-3 md:grid-cols-2">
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
        ) : filtered.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {filtered.map((r) => {
              const isSelected = r.id === selected?.id
              return (
                <li
                  key={r.id}
                  className={`flex flex-col gap-3 rounded-2xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isSelected
                      ? 'border-civic bg-haze/70 dark:bg-blue-950/50'
                      : 'border-line bg-cloud/40 hover:border-civic/40 dark:bg-slate-800/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(r)}
                    className="w-full min-w-0 text-left sm:flex-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="whitespace-nowrap text-xs font-extrabold text-civic tabular-nums">{r.code}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 font-display text-sm font-bold text-navy sm:truncate">{r.title}</p>
                    <p className="text-xs text-muted">
                      {r.area} · {r.category}
                    </p>
                  </button>
                  <Link
                    to={`/dashboard/reports/${r.id}`}
                    className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-civic hover:border-civic sm:min-h-10 sm:w-auto dark:bg-slate-900"
                  >
                    Detail
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted">
            Tidak ada titik laporan publik yang cocok dengan kombinasi filter di atas.
          </p>
        )}
      </Panel>
    </DashboardShell>
  )
}

/** Halaman /dashboard/notifications: Pusat notifikasi perubahan status laporan (PRD FR-12). */
export function CitizenNotificationsPage() {
  const { user } = useAuth()
  const { prefs } = usePreferences()
  const { items: notifications } = useNotificationsFeed(Boolean(user))
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)
  const [markingAll, setMarkingAll] = useState(false)
  const [notifStatus, setNotifStatus] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  const handleMarkAllRead = async () => {
    setMarkingAll(true)
    setNotifStatus(null)
    try {
      await markAllNotificationsRead()
      setNotifStatus({ tone: 'ok', text: 'Semua notifikasi ditandai sudah dibaca.' })
    } catch (e) {
      setNotifStatus({ tone: 'err', text: e instanceof Error ? e.message : 'Gagal menandai notifikasi.' })
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <DashboardShell
      role="citizen"
      title="Notifikasi Laporan"
      subtitle="Pantau setiap pemberitahuan perubahan status dan catatan tindak lanjut dari admin."
      headerActions={
        unreadIds.length > 0 ? (
          <button
            type="button"
            disabled={markingAll}
            onClick={() => void handleMarkAllRead()}
            className={`${btnGhost} !px-4 !py-2.5 text-sm`}
          >
            {markingAll ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4 text-progress-deep" aria-hidden="true" />
            )}
            {markingAll ? 'Menandai...' : `Tandai Semua Dibaca (${unreadIds.length})`}
          </button>
        ) : undefined
      }
    >
      {notifStatus && (
        <div
          role={notifStatus.tone === 'err' ? 'alert' : 'status'}
          className={`mb-5 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            notifStatus.tone === 'err'
              ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
          }`}
        >
          {notifStatus.tone === 'err' ? (
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{notifStatus.text}</span>
        </div>
      )}
      {!prefs.notificationsEnabled && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <span>Notifikasi dalam aplikasi sedang dinonaktifkan. Lencana dan pengingat di bilah atas disembunyikan.</span>
          <Link to="/dashboard/settings" className="font-extrabold text-civic hover:underline">
            Aktifkan di Pengaturan
          </Link>
        </div>
      )}
      <Panel
        title="Riwayat Notifikasi Dalam Aplikasi (FR-12)"
        subtitle="Klik judul laporan untuk membuka halaman pelacakan statusnya"
        accentTop="civic"
        aside={
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Bell className="size-3.5" aria-hidden="true" />
            {unreadIds.length > 0 ? `${unreadIds.length} belum dibaca` : 'Semua terbaca'}
          </span>
        }
      >
        {notifications.length ? (
          <ul className="divide-y divide-line">
            {notifications.map((n) => (
              <li key={n.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 size-2.5 shrink-0 rounded-full ${!n.read ? 'bg-coral' : 'bg-line'}`}
                    aria-label={!n.read ? 'Belum dibaca' : undefined}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-civic tabular-nums">{n.title}</span>
                      <span className="text-[11px] text-muted tabular-nums">{fmtDateTime(n.at)}</span>
                    </div>
                    <Link
                      to={n.reportId ? `/dashboard/reports/${n.reportId}` : '/dashboard/notifications'}
                      onClick={() => void markNotificationRead(n.id)}
                      className="mt-1 block font-display text-sm font-bold text-navy hover:text-civic"
                    >
                      {n.message}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">Belum ada notifikasi yang tercatat.</p>
        )}
      </Panel>
    </DashboardShell>
  )
}

/** Halaman /dashboard/profile: Pengaturan profil warga dan preferensi tampilan (PRD FR-01 & 7.1). */
export function CitizenProfilePage() {
  const { user, updateProfile } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [confirmName, setConfirmName] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [confirmAware, setConfirmAware] = useState(false)
  const [saved, setSaved] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const changingPassword = Boolean(newPassword || confirmNewPassword || currentPassword)

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) {
      setErr('Nama tampilan minimal 2 karakter.')
      setSaved('')
      return
    }
    if (changingPassword) {
      if (!currentPassword) {
        setErr('Masukkan kata sandi saat ini untuk mengubah kata sandi.')
        setSaved('')
        return
      }
      if (newPassword.length < 8) {
        setErr('Kata sandi baru minimal 8 karakter.')
        setSaved('')
        return
      }
      if (newPassword !== confirmNewPassword) {
        setErr('Pengulangan kata sandi baru tidak sama.')
        setSaved('')
        return
      }
      if (
        confirmName.trim().toLowerCase() !== (user?.name ?? '').trim().toLowerCase() ||
        confirmEmail.trim().toLowerCase() !== (user?.email ?? '').trim().toLowerCase()
      ) {
        setErr('Tuliskan kembali nama tampilan dan email akun dengan benar sebagai konfirmasi bahwa ini Anda.')
        setSaved('')
        return
      }
      if (!confirmAware) {
        setErr('Centang kotak konfirmasi kesadaran mengganti kata sandi terlebih dahulu.')
        setSaved('')
        return
      }
    }
    setErr('')
    setSaving(true)
    try {
      const res = await updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      })
      if (!res.ok) {
        setErr(res.error)
        setSaved('')
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setConfirmName('')
      setConfirmEmail('')
      setConfirmAware(false)
      setSaved(newPassword ? 'Profil dan kata sandi berhasil diperbarui.' : 'Profil berhasil disimpan ke server.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardShell
      role="citizen"
      title="Profil Akun"
      subtitle="Kelola identitas dasar akun pelapor."
    >
      <div className="grid gap-6 xl:grid-cols-12">
        <Panel
          title="Data Dasar Pelapor (PRD FR-01)"
          subtitle="Kami hanya meminta data minimum yang relevan untuk pelaporan"
          accentTop="civic"
          className="min-w-0 xl:col-span-7"
        >
          <form onSubmit={handleSave} className="space-y-4" noValidate>
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-bold text-navy">
                Nama tampilan
              </label>
              <input
                id="prof-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${inputCls} text-sm`}
                autoComplete="name"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="mb-1 block text-xs font-bold text-navy">
                Alamat email akun
              </label>
              <input
                id="prof-email"
                value={user?.email ?? ''}
                readOnly
                className={`${inputCls} bg-cloud/80 text-sm text-muted dark:bg-slate-800/80`}
              />
              <p className="mt-1 text-xs text-muted">
                Email tidak ditampilkan kepada publik pada halaman peta maupun daftar laporan.
              </p>
            </div>

            <div>
              <label htmlFor="prof-phone" className="mb-1 block text-xs font-bold text-navy">
                Nomor telepon tindak lanjut (opsional)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Opsional, mis. 0812xxxx"
                  autoComplete="tel"
                  className={`${inputCls} pl-10 text-sm`}
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                Boleh dikosongkan. Hanya dicatat apabila admin membutuhkan konfirmasi titik lokasi.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-cloud/60 px-3.5 py-2.5 text-xs text-muted dark:bg-slate-800/60">
              Terdaftar pada sesi browser:{' '}
              <strong className="font-bold text-navy">
                {user?.createdAt ? fmt(user.createdAt) : fmt(new Date().toISOString())}
              </strong>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <p className="text-xs font-bold text-navy">Ubah Kata Sandi (Opsional)</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="prof-cur-pw" className="mb-1 block text-xs font-semibold text-muted">
                    Kata sandi saat ini
                  </label>
                  <input
                    id="prof-cur-pw"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Kosongkan jika tidak mengubah"
                    className={`${inputCls} text-sm`}
                  />
                </div>
                <div>
                  <label htmlFor="prof-new-pw" className="mb-1 block text-xs font-semibold text-muted">
                    Kata sandi baru
                  </label>
                  <input
                    id="prof-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    className={`${inputCls} text-sm`}
                  />
                </div>
                <div>
                  <label htmlFor="prof-new-pw2" className="mb-1 block text-xs font-semibold text-muted">
                    Ulangi kata sandi baru
                  </label>
                  <input
                    id="prof-new-pw2"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Ketik ulang kata sandi baru"
                    className={`${inputCls} text-sm`}
                  />
                </div>
              </div>

              {changingPassword && (
                <div
                  role="alert"
                  className="space-y-3 rounded-2xl border border-amber-300/90 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                    <div>
                      <p className="font-extrabold">Konfirmasi bahwa ini benar-benar Anda</p>
                      <p className="mt-0.5 leading-relaxed opacity-90">
                        Tuliskan kembali <strong>nama tampilan</strong> dan <strong>email akun</strong> Anda agar yakin sebelum mengganti kata sandi.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prof-confirm-name" className="mb-1 block font-bold">
                        Tuliskan kembali nama
                      </label>
                      <input
                        id="prof-confirm-name"
                        value={confirmName}
                        onChange={(e) => setConfirmName(e.target.value)}
                        placeholder={user?.name ?? 'Nama akun Anda'}
                        className={`${inputCls} text-sm`}
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-confirm-email" className="mb-1 block font-bold">
                        Tuliskan kembali email
                      </label>
                      <input
                        id="prof-confirm-email"
                        type="email"
                        value={confirmEmail}
                        onChange={(e) => setConfirmEmail(e.target.value)}
                        placeholder={user?.email ?? 'Email akun Anda'}
                        className={`${inputCls} text-sm`}
                      />
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={confirmAware}
                      onChange={(e) => setConfirmAware(e.target.checked)}
                      className="size-4 rounded border-amber-400 accent-civic"
                    />
                    <span>Saya sadar dan mengonfirmasi ingin mengganti kata sandi akun ini.</span>
                  </label>
                </div>
              )}
            </div>

            {err && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                {err}
              </p>
            )}
            {saved && (
              <p role="status" className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                {saved}
              </p>
            )}

            <div className="pt-1">
              <button type="submit" disabled={saving} className={`${btnPrimary} !px-5 !py-2.5 text-sm`}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <UserCheck className="size-4" aria-hidden="true" />
                )}
                {saving ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Informasi Darurat & Pengaturan" accentTop="amber" className="min-w-0 self-start xl:col-span-5">
          <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-surface-warm p-4 text-xs leading-relaxed text-orange-950 dark:border-orange-900/50 dark:bg-slate-800 dark:text-orange-200">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden="true" />
            <p>
              <strong className="font-bold">Bukan layanan keadaan darurat (PRD 7.1):</strong> Apabila kerusakan fasilitas
              menimbulkan bahaya keselamatan langsung atau kecelakaan, segera hubungi layanan darurat 112 atau otoritas resmi setempat.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cloud/60 px-4 py-3 text-xs dark:bg-slate-800/60">
            <span className="text-muted">Tema gelap/terang, notifikasi, dan privasi peta ada di Pengaturan.</span>
            <Link to="/dashboard/settings" className="font-bold text-civic hover:underline">
              Buka Pengaturan
            </Link>
          </div>
        </Panel>
      </div>
    </DashboardShell>
  )
}

/** Halaman /dashboard/settings: Pengaturan tema, notifikasi, privasi pelaporan default, dan akun warga. */
export function CitizenSettingsPage() {
  const { user } = useAuth()
  const { theme, toggle } = useTheme()
  const { prefs, updatePreferences } = usePreferences()
  const [savedNote, setSavedNote] = useState('')

  const notifySaved = (text: string) => {
    setSavedNote(text)
    window.setTimeout(() => setSavedNote(''), 2600)
  }

  const visOptions: { value: Exclude<Visibility, 'RESTRICTED'>; label: string; desc: string }[] = [
    {
      value: 'PUBLIC',
      label: 'Publik (Tampil di Peta)',
      desc: 'Titik lokasi laporan dan foto yang disetujui tampil di peta publik & peta sekitar tanpa identitas pelapor.',
    },
    {
      value: 'GENERALIZED',
      label: 'Disamarkan ke Kecamatan',
      desc: 'Titik lokasi dibulatkan ke area kecamatan pada tampilan peta publik.',
    },
  ]

  return (
    <DashboardShell
      role="citizen"
      title="Pengaturan Aplikasi"
      subtitle="Atur tema tampilan, notifikasi dalam aplikasi, dan preferensi privasi saat melapor."
    >
      {savedNote && (
        <p
          role="status"
          className="mb-5 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {savedNote}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <Panel title="Tampilan & Notifikasi" accentTop="civic" className="min-w-0 xl:col-span-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div>
                <p className="text-sm font-bold text-navy">Mode Gelap (Dark Mode)</p>
                <p className="mt-0.5 text-xs text-muted">
                  Mode aktif saat ini: {theme === 'dark' ? 'Gelap' : 'Terang'}.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={theme === 'dark'}
                onClick={() => {
                  toggle()
                  notifySaved(theme === 'dark' ? 'Mode terang diaktifkan.' : 'Mode gelap diaktifkan.')
                }}
                className={`${btnGhost} !px-4 !py-2.5 text-xs`}
              >
                {theme === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
                {theme === 'dark' ? 'Aktif (Ubah ke Terang)' : 'Nonaktif (Ubah ke Gelap)'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div>
                <p className="text-sm font-bold text-navy">Notifikasi Status Laporan</p>
                <p className="mt-0.5 text-xs text-muted">
                  {prefs.notificationsEnabled
                    ? 'Aktif: lencana pembaruan status tampil di ikon lonceng atas.'
                    : 'Nonaktif: lencana notifikasi disembunyikan sementara.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.notificationsEnabled}
                onClick={() => {
                  const next = !prefs.notificationsEnabled
                  updatePreferences({ notificationsEnabled: next })
                  notifySaved(next ? 'Notifikasi diaktifkan.' : 'Notifikasi dinonaktifkan.')
                }}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                  prefs.notificationsEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-line bg-cloud text-muted dark:bg-slate-800'
                }`}
              >
                <Bell className="size-4" aria-hidden="true" />
                {prefs.notificationsEnabled ? 'Notifikasi Aktif' : 'Notifikasi Nonaktif'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted">Lihat seluruh riwayat perubahan status laporanmu.</p>
              <Link to="/dashboard/notifications" className="text-xs font-bold text-civic hover:underline">
                Buka Halaman Notifikasi
              </Link>
            </div>
          </div>
        </Panel>

        <Panel title="Privasi Pelaporan & Akun" accentTop="amber" className="min-w-0 xl:col-span-6">
          <div className="space-y-4">
            <div>
              <p className="text-sm font-bold text-navy">Visibilitas Default Laporan Baru</p>
              <p className="mt-0.5 text-xs text-muted">
                Dipakai sebagai pilihan awal saat kamu membuka formulir Buat Laporan.
              </p>
              <div className="mt-3 space-y-2">
                {visOptions.map((opt) => {
                  const selected = prefs.defaultVisibility === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        updatePreferences({ defaultVisibility: opt.value })
                        notifySaved(`Visibilitas default diubah ke ${opt.label}.`)
                      }}
                      className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-civic bg-haze/70 dark:border-civic/60 dark:bg-blue-950/50'
                          : 'border-line bg-cloud/50 hover:border-civic/40 dark:bg-slate-800/50'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-navy">{opt.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{opt.desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-navy">{user?.name ?? 'Warga Pelapor'}</p>
                <p className="truncate text-[11px] text-muted">{user?.email ?? 'Akun warga'}</p>
              </div>
              <Link
                to="/dashboard/profile"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-cloud/70 px-3.5 py-2 text-xs font-bold text-navy hover:border-civic hover:text-civic sm:min-h-10 dark:bg-slate-800"
              >
                <UserCheck className="size-3.5 text-civic" aria-hidden="true" />
                Kelola Profil Akun
              </Link>
            </div>
          </div>
        </Panel>
      </div>
    </DashboardShell>
  )
}
