import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Legend, Page, StatusBadge, card, inputCls } from '../components/ui'
import { ReportMap } from '../components/ReportMap'
import { allStatuses, categories, type Status } from '../data'
import { fmt, useReportsFeed, type Report } from '../lib/store'

function Row({ r, i }: { r: Report; i: number }) {
  return (
    <motion.li initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }} whileHover={{ y: -2 }}>
      <Link to={`/reports/${r.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-line bg-white p-4 shadow-soft transition hover:border-civic/50 hover:shadow-lift dark:bg-slate-900">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate font-semibold">{r.title}</p>
          <p className="mt-1 text-sm text-muted">
            {r.code} · {r.area} · {fmt(r.createdAt)}
            {r.demo && ' · Simulasi'}
          </p>
        </div>
        <span className="shrink-0"><StatusBadge status={r.status} /></span>
      </Link>
    </motion.li>
  )
}

function Filters({ q, setQ, st, setSt, cat, setCat }: { q: string; setQ: (v: string) => void; st: string; setSt: (v: string) => void; cat?: string; setCat?: (v: string) => void }) {
  return (
    <div className={`${card} flex flex-wrap gap-3 p-3`}>
      <input aria-label="Cari judul atau kode" placeholder="Cari judul atau kode" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} sm:max-w-xs`} />
      <select aria-label="Filter status" value={st} onChange={(e) => setSt(e.target.value)} className={`${inputCls} sm:max-w-[13rem]`}>
        <option value="">Semua status</option>
        {allStatuses.map((s) => <option key={s}>{s}</option>)}
      </select>
      {setCat && (
        <select aria-label="Filter kategori" value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputCls} sm:max-w-[16rem]`}>
          <option value="">Semua kategori</option>
          {categories.map((c) => <option key={c.name}>{c.name}</option>)}
        </select>
      )}
    </div>
  )
}

function useFiltered() {
  const { reports, loading, error, reload } = useReportsFeed('public')
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [cat, setCat] = useState('')
  const list = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.visibility !== 'RESTRICTED' &&
          (!st || r.status === (st as Status)) &&
          (!cat || r.category === cat) &&
          (!q || `${r.title} ${r.code} ${r.publicLocationLabel ?? ''}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [reports, st, cat, q],
  )
  return { list, loading, error, reload, q, setQ, st, setSt, cat, setCat }
}

export function ReportsPage() {
  const f = useFiltered()
  return (
    <Page wide title="Laporan publik" intro="Laporan yang boleh dipublikasikan. Identitas pelapor tidak ditampilkan.">
      <Filters q={f.q} setQ={f.setQ} st={f.st} setSt={f.setSt} cat={f.cat} setCat={f.setCat} />
      {f.error ? (
        <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-bold">{f.error}</p>
          <button type="button" onClick={() => void f.reload()} className="mt-3 rounded-xl bg-red-800 px-3.5 py-2 text-xs font-bold text-white">
            Muat Ulang
          </button>
        </div>
      ) : f.loading && f.list.length === 0 ? (
        <div role="status" aria-label="Memuat daftar laporan publik" className="mt-6 grid gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-2.5 rounded-2xl border border-line bg-white p-4 shadow-soft dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-20 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                <div className="h-5 w-24 animate-pulse rounded-full bg-line dark:bg-slate-800" />
              </div>
              <div className="h-4 w-4/5 animate-pulse rounded-lg bg-line dark:bg-slate-800" />
              <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : f.list.length ? (
        <ul className="mt-6 grid gap-3 md:grid-cols-2">{f.list.map((r, i) => <Row key={r.id} r={r} i={i} />)}</ul>
      ) : (
        <p className="mt-8 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-muted dark:bg-slate-900">
          Tidak ada laporan publik yang cocok dengan filter ini.
        </p>
      )}
    </Page>
  )
}

export function MapPage() {
  const f = useFiltered()
  const geoList = useMemo(() => f.list.filter((r) => r.lat != null && r.lng != null), [f.list])
  return (
    <Page wide title="Peta laporan" intro="Titik berwarna menunjukkan status laporan. Daftar di samping adalah alternatif aksesibel peta.">
      <Filters q={f.q} setQ={f.setQ} st={f.st} setSt={f.setSt} cat={f.cat} setCat={f.setCat} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Legend />
        <span className="text-xs text-muted tabular-nums">{geoList.length} titik di peta · {f.list.length} total di daftar</span>
      </div>
      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        {f.loading && f.list.length === 0 ? (
          <>
            <div role="status" aria-label="Memuat peta laporan" className="h-[420px] animate-pulse rounded-2xl border border-line bg-white lg:col-span-8 lg:h-[620px] dark:bg-slate-900" />
            <div role="status" aria-label="Memuat daftar titik laporan" className="space-y-3 lg:col-span-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="space-y-2 rounded-2xl border border-line bg-white p-4 dark:bg-slate-900">
                  <div className="h-3.5 w-20 animate-pulse rounded-full bg-line dark:bg-slate-800" />
                  <div className="h-4 w-3/4 animate-pulse rounded-lg bg-line dark:bg-slate-800" />
                  <div className="h-3 w-1/2 animate-pulse rounded-full bg-line/80 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <ReportMap reports={geoList} className="z-0 h-[420px] lg:col-span-8 lg:h-[620px]" />
            <ul className="grid max-h-[620px] grid-cols-[minmax(0,1fr)] content-start gap-3 overflow-y-auto pb-1 lg:col-span-4">{f.list.map((r, i) => <Row key={r.id} r={r} i={i} />)}</ul>
          </>
        )}
      </div>
      <p className="mt-4 text-xs text-muted">Laporan bertanda Simulasi adalah data contoh berlabel; laporan dengan lokasi manual tampil pada daftar.</p>
    </Page>
  )
}
