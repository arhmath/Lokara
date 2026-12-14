import { useEffect, useState } from 'react'
import { Page, card } from '../components/ui'
import { fetchPublicStatisticsApi, STATUS_FROM_API, type PublicStatisticsResponse } from '../lib/store'

export default function StatisticsPage() {
  const [data, setData] = useState<PublicStatisticsResponse | null>(null)
  const [err, setErr] = useState('')
  const [showDemo, setShowDemo] = useState(false)

  useEffect(() => {
    fetchPublicStatisticsApi(true)
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Gagal memuat statistik publik.'))
  }, [])

  const stats = showDemo && data?.combined_with_demo ? data.combined_with_demo : data?.real_reports

  return (
    <Page
      wide
      title="Statistik Publik"
      intro="Ringkasan laporan yang diterima, diverifikasi, dan diselesaikan. Data nyata dipisahkan dari data simulasi (PRD FR-11)."
    >
      {err ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-bold text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          {err}
        </div>
      ) : !data || !stats ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 text-xs shadow-soft dark:bg-slate-900">
            <div>
              <span className="font-bold text-navy">Sumber data aktif: </span>
              <span className="font-semibold text-civic">
                {showDemo ? 'Laporan Nyata + Data Simulasi / Demo (Terlabel)' : 'Laporan Nyata Warga Saja'}
              </span>
              <span className="ml-2 text-muted">
                ({data.demo_reports_summary.total_demo_reports} data simulasi terpisah di sistem)
              </span>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-navy">
              <input
                type="checkbox"
                checked={showDemo}
                onChange={(e) => setShowDemo(e.target.checked)}
                className="size-4 accent-civic"
              />
              Sertakan {data.demo_reports_summary.label}
            </label>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Laporan Diterima', stats.total_received, 'Total masuk'],
              ['Terverifikasi & Diproses', stats.total_verified, 'Sudah diverifikasi admin'],
              ['Selesai', stats.total_completed, 'Bukti penyelesaian diperiksa'],
              ['Ditolak / Duplikat', stats.total_rejected_or_duplicate, 'Tidak diproses lanjut'],
            ].map(([label, val, hint]) => (
              <div key={String(label)} className={`${card} p-5`}>
                <dt className="text-xs font-bold text-muted">{label}</dt>
                <dd className="mt-2 font-display text-3xl font-extrabold text-navy tabular-nums">{val}</dd>
                <p className="mt-1 text-xs text-muted">{hint}</p>
              </div>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={`${card} p-5`}>
              <h2 className="font-display text-lg font-extrabold text-navy">Berdasarkan Kategori</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {stats.by_category.map((row) => (
                  <li key={row.category} className="flex items-center justify-between border-b border-line/60 pb-2 last:border-0">
                    <span className="text-navy">{row.category}</span>
                    <strong className="font-display text-navy tabular-nums">{row.count}</strong>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`${card} p-5`}>
              <h2 className="font-display text-lg font-extrabold text-navy">Berdasarkan Kecamatan Kota Palu</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {stats.by_region.map((row) => (
                  <li key={row.region} className="flex items-center justify-between border-b border-line/60 pb-2 last:border-0">
                    <span className="text-navy">{row.region}</span>
                    <strong className="font-display text-navy tabular-nums">{row.count}</strong>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className={`${card} p-5`}>
            <h2 className="font-display text-lg font-extrabold text-navy">Distribusi Status</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(stats.by_status).map(([code, count]) => (
                <div key={code} className="rounded-xl border border-line bg-cloud/50 p-3 text-xs dark:bg-slate-800/50">
                  <p className="font-semibold text-muted">{STATUS_FROM_API[code] ?? code}</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-navy tabular-nums">{count}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </Page>
  )
}
