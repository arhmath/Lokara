import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Legend, Page, StatusBadge, card, inputCls } from '../components/ui'
import { ReportMap } from '../components/ReportMap'
import { allStatuses, categories, type Status } from '../data'
import { fmt, loadReports, type Report } from '../lib/store'
import { useAuth } from '../lib/auth'

function Row({ r, i }: { r: Report; i: number }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: Math.min(i, 8) * 0.045 }} whileHover={{ y: -2 }}>
      <Link to={`/reports/${r.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-line bg-white p-4 shadow-soft transition hover:border-civic/50 hover:shadow-lift dark:bg-slate-900">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate font-semibold">{r.title}</p>
          <p className="mt-1 text-sm text-muted">{r.code} · {r.area} · {fmt(r.createdAt)}{r.demo && ' · Simulasi'}</p>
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

function useFiltered(mine: boolean) {
  const { user } = useAuth()
  const [q, setQ] = useState(''), [st, setSt] = useState(''), [cat, setCat] = useState('')
  const all = useMemo(() => loadReports(), [])
  const list = all.filter((r) =>
    (!mine || r.owner === user?.email) && (!st || r.status === (st as Status)) && (!cat || r.category === cat) &&
    (!q || `${r.title} ${r.code}`.toLowerCase().includes(q.toLowerCase())))
  return { list, q, setQ, st, setSt, cat, setCat }
}

export function ReportsPage({ mine = false }: { mine?: boolean }) {
  const f = useFiltered(mine)
  return (
    <Page wide title={mine ? 'Laporan saya' : 'Laporan publik'} intro={mine ? 'Pantau status dan riwayat laporan yang kamu kirim.' : 'Laporan yang boleh dipublikasikan. Identitas pelapor tidak ditampilkan.'}>
      <Filters {...f} />
      {f.list.length ? (
        <ul className="mt-6 grid gap-3 md:grid-cols-2"><AnimatePresence mode="popLayout" initial>{f.list.map((r, i) => <Row key={r.id} r={r} i={i} />)}</AnimatePresence></ul>
      ) : (
        <p className="mt-8 rounded-2xl border border-dashed border-line bg-white p-8 text-center text-muted dark:bg-slate-900">
          {mine ? 'Kamu belum punya laporan. Temukan fasilitas rusak? Buat laporan pertamamu.' : 'Tidak ada laporan yang cocok dengan filter ini.'}
        </p>
      )}
    </Page>
  )
}

export function MapPage() {
  const f = useFiltered(false)
  return (
    <Page wide title="Peta laporan" intro="Titik berwarna menunjukkan status laporan. Daftar di samping adalah alternatif peta.">
      <Filters {...f} />
      <div className="mt-4"><Legend /></div>
      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        <ReportMap reports={f.list} className="z-0 h-[420px] lg:col-span-8 lg:h-[620px]" />
        <ul className="grid max-h-[620px] grid-cols-[minmax(0,1fr)] content-start gap-3 overflow-y-auto pb-1 lg:col-span-4"><AnimatePresence mode="popLayout" initial>{f.list.map((r, i) => <Row key={r.id} r={r} i={i} />)}</AnimatePresence></ul>
      </div>
      <p className="mt-4 text-xs text-muted">Titik pada peta berasal dari data simulasi.</p>
    </Page>
  )
}
