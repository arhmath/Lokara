import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Footer, Header, btnGhost, btnPrimary, inputCls } from '../components/ui'
import { SplitWords } from '../components/fx'
import type { CameraPreset } from '../components/twin3d/geometry'
import { KpiStrip, type KpiItem } from '../components/dashboard/KpiStrip'
import { TwinSection } from '../components/dashboard/TwinSection'
import { AdminQueueTable } from '../components/dashboard/AdminQueueTable'
import { AdminActionPanel } from '../components/dashboard/AdminActionPanel'
import { AreaDistributionChart } from '../components/dashboard/AreaDistributionChart'
import { Panel } from '../components/dashboard/Panel'
import { allStatuses, regions, type Status } from '../data'
import { loadReports, resetDemoReports, updateReportStatus, type Report } from '../lib/store'
import { useAuth } from '../lib/auth'

const proses: Status[] = ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan']

export default function AdminDashboard() {
  const { user } = useAuth()
  const [reports, setReports] = useState<Report[]>(() => loadReports())
  const [q, setQ] = useState('')
  const [areaFilter, setAreaFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | Status>('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(() => loadReports()[0]?.id ?? null)
  const [preset, setPreset] = useState<CameraPreset>('overview')
  const [nextStatus, setNextStatus] = useState<Status>('Terverifikasi')
  const [note, setNote] = useState('')
  const [savedMsg, setSavedMsg] = useState('')

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return reports.filter((r) => {
      if (areaFilter !== 'ALL' && r.area !== areaFilter) return false
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (needle && !`${r.code} ${r.title} ${r.area} ${r.category}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [reports, q, areaFilter, statusFilter])

  const selected = filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null

  const pickReport = (r: Report) => {
    setSelectedId(r.id)
    setNextStatus(r.status)
    setPreset('focus')
    setSavedMsg('')
  }

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    if (!selected) return
    const updated = updateReportStatus(selected.id, nextStatus, note)
    setReports(updated)
    setNote('')
    setSavedMsg(`Status ${selected.code} diperbarui ke "${nextStatus}".`)
  }

  const handleReset = () => {
    const fresh = resetDemoReports()
    setReports(fresh)
    setSelectedId(fresh[0]?.id ?? null)
    setSavedMsg('Data simulasi Kota Palu dipulihkan.')
  }

  const total = reports.length
  const pendingCount = reports.filter((r) => r.status === 'Menunggu Verifikasi').length
  const activeCount = reports.filter((r) => proses.includes(r.status)).length
  const doneCount = reports.filter((r) => r.status === 'Selesai').length
  const donePct = total ? Math.round((doneCount / total) * 100) : 0

  const kpis: KpiItem[] = [
    { label: 'Total laporan', value: total, note: 'Kota Palu', dotColor: '#2563eb' },
    { label: 'Perlu verifikasi', value: pendingCount, note: 'antrean prioritas', dotColor: '#f59e0b', valueClass: pendingCount > 0 ? 'text-amber-700' : 'text-navy' },
    { label: 'Dalam penanganan', value: activeCount, note: 'koordinasi & lapangan', dotColor: '#6366f1' },
    { label: 'Selesai (%)', value: donePct, note: `${doneCount} dari ${total} laporan`, dotColor: '#35b779', valueClass: 'text-progress-deep' },
  ]

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <section className="relative overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-white via-[#f7faff] to-[#e9f1ff] p-7 shadow-soft dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/90 sm:p-9">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-civic/20 bg-white px-3 py-1 text-xs font-semibold text-civic shadow-sm dark:bg-slate-800">
                <span className="size-2 rounded-full bg-civic" aria-hidden="true" />
                Konsol Admin · Kota Palu, Sulawesi Tengah
              </span>
              <SplitWords as="h1" delay={0.05} text="Pusat kendali tindak lanjut." className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl" />
              <p className="mt-1.5 text-sm text-muted">Masuk sebagai {user?.name ?? 'Admin Kota Palu'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={handleReset} className={btnGhost}>Reset data demo</button>
              <Link to="/dashboard" className={btnPrimary}>Lihat Dashboard Warga</Link>
            </div>
          </div>
        </section>

        <KpiStrip items={kpis} ariaLabel="Ringkasan operasi admin" />

        <section className="mt-6 rounded-3xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900" aria-label="Filter laporan">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="admin-q" className="sr-only">Cari laporan</label>
              <input
                id="admin-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari kode (LOK-0042), jalan, atau masalah…"
                className={inputCls}
              />
            </div>
            <div className="md:col-span-4">
              <label htmlFor="admin-area" className="sr-only">Filter kecamatan</label>
              <select id="admin-area" value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} className={inputCls}>
                <option value="ALL">Semua Kecamatan Kota Palu</option>
                {regions.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="admin-status" className="sr-only">Filter status</label>
              <select id="admin-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Status)} className={inputCls}>
                <option value="ALL">Semua Status</option>
                {allStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </section>

        <TwinSection
          title="Pemantauan Spasial Kota Palu"
          subtitle="Klik pin 3D atau marker Leaflet untuk langsung membuka panel tindak lanjut"
          reports={filtered}
          selected={selected}
          onSelect={pickReport}
          preset={preset}
          onPreset={setPreset}
          detailBase="/reports"
          layoutPrefix="admin"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <AdminQueueTable reports={filtered} selectedId={selected?.id ?? null} onSelect={pickReport} />
          <AdminActionPanel
            selected={selected}
            nextStatus={nextStatus}
            onChangeStatus={setNextStatus}
            note={note}
            onChangeNote={setNote}
            savedMsg={savedMsg}
            onSave={handleSave}
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <AreaDistributionChart items={reports} />
          <Panel title="Alur verifikasi admin Kota Palu" className="lg:col-span-7">
            <ol className="grid gap-3 text-sm sm:grid-cols-2">
              <li className="rounded-2xl border border-line bg-cloud/60 p-4">
                <p className="font-semibold text-navy">1. Verifikasi awal</p>
                <p className="mt-1 text-xs text-muted">Periksa kejelasan foto bukti, titik koordinat di Palu, dan cek duplikasi laporan.</p>
              </li>
              <li className="rounded-2xl border border-line bg-cloud/60 p-4">
                <p className="font-semibold text-navy">2. Koordinasi instansi</p>
                <p className="mt-1 text-xs text-muted">Teruskan ke dinas terkait (PUPR, Dishub, DLH Kota Palu) beserta catatan lokasi.</p>
              </li>
              <li className="rounded-2xl border border-line bg-cloud/60 p-4">
                <p className="font-semibold text-navy">3. Pemantauan lapangan</p>
                <p className="mt-1 text-xs text-muted">Ubah ke Dalam Penanganan saat tim sudah turun dan beri estimasi waktu.</p>
              </li>
              <li className="rounded-2xl border border-line bg-cloud/60 p-4">
                <p className="font-semibold text-navy">4. Penyelesaian</p>
                <p className="mt-1 text-xs text-muted">Tandai Selesai hanya setelah perbaikan terkonfirmasi agar warga menerima riwayat akurat.</p>
              </li>
            </ol>
          </Panel>
        </div>
      </main>
      <Footer />
    </>
  )
}
