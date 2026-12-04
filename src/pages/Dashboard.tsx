import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Footer, Header, btnGhost, btnPrimary } from '../components/ui'
import { SplitWords } from '../components/fx'
import type { CameraPreset } from '../components/twin3d/geometry'
import { KpiStrip, type KpiItem } from '../components/dashboard/KpiStrip'
import { TwinSection } from '../components/dashboard/TwinSection'
import { InflowChart } from '../components/dashboard/InflowChart'
import { StatusMixChart } from '../components/dashboard/StatusMixChart'
import { CategoryRankChart } from '../components/dashboard/CategoryRankChart'
import { WaitingTable } from '../components/dashboard/WaitingTable'
import { type Status } from '../data'
import { loadReports, type Report } from '../lib/store'
import { useAuth } from '../lib/auth'

const proses: Status[] = ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan']

export default function Dashboard() {
  const { user, signIn } = useAuth()
  const all = useMemo(() => loadReports(), [])
  const mine = all.filter((r) => r.owner === user?.email)
  const sim = !mine.length
  const items = sim ? all : mine

  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null)
  const [preset, setPreset] = useState<CameraPreset>('overview')

  const selected = items.find((r) => r.id === selectedId) ?? items[0] ?? null
  const pickReport = (r: Report) => {
    setSelectedId(r.id)
    setPreset('focus')
  }

  const count = (f: (r: Report) => boolean) => items.filter(f).length
  const total = items.length
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)

  const kpis: KpiItem[] = [
    { label: 'Total laporan', value: total, note: sim ? 'data simulasi Kota Palu' : 'laporan milikmu', dotColor: '#2563eb' },
    { label: 'Menunggu verifikasi', value: count((r) => r.status === 'Menunggu Verifikasi'), note: `${pct(count((r) => r.status === 'Menunggu Verifikasi'))}% dari total`, dotColor: '#f59e0b' },
    { label: 'Dalam proses', value: count((r) => proses.includes(r.status)), note: `${pct(count((r) => proses.includes(r.status)))}% dari total`, dotColor: '#6366f1' },
    { label: 'Selesai', value: count((r) => r.status === 'Selesai'), note: `${pct(count((r) => r.status === 'Selesai'))}% dari total`, dotColor: '#35b779', valueClass: 'text-progress-deep' },
  ]

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <section className="relative overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-white via-[#f7faff] to-[#e9f1ff] p-7 shadow-soft dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/90 sm:p-9">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-civic/20 bg-white px-3 py-1 text-xs font-semibold text-civic shadow-sm dark:bg-slate-800">
                <span className="size-2 rounded-full bg-progress" aria-hidden="true" />
                Dashboard Warga · Kota Palu, Sulawesi Tengah
              </span>
              <SplitWords as="h1" delay={0.05} text={`Halo, ${user?.name.split(' ')[0] ?? 'Warga'}.`} className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl" />
              <p className="mt-1.5 text-sm text-muted">
                {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {user && (
                <Link
                  to="/admin"
                  onClick={() => { if (user.role !== 'ADMIN') signIn({ ...user, role: 'ADMIN' }) }}
                  className={btnGhost}
                >
                  Buka Dashboard Admin
                </Link>
              )}
              <Link to="/dashboard/reports/create" className={btnPrimary}>Buat laporan</Link>
            </div>
          </div>
          {sim && (
            <p className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-900">
              Kamu belum punya laporan pribadi, jadi statistik dan peta di bawah menampilkan data simulasi Kota Palu.
            </p>
          )}
        </section>

        <KpiStrip items={kpis} ariaLabel="Ringkasan laporan warga" />

        <TwinSection
          title="Kembar Digital Kota Palu"
          subtitle="Pantau sebaran laporan lewat miniatur 3D Teluk Palu dan peta interaktif Leaflet"
          reports={items}
          selected={selected}
          onSelect={pickReport}
          preset={preset}
          onPreset={setPreset}
          detailBase="/dashboard/reports"
          layoutPrefix="citizen"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <InflowChart items={items} />
          <StatusMixChart items={items} />
          <CategoryRankChart items={items} />
          <WaitingTable items={items} selectedId={selected?.id ?? null} onSelect={pickReport} base="/dashboard" />
        </div>
      </main>
      <Footer />
    </>
  )
}
