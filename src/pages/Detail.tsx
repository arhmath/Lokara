import { Link, useLocation, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import PinScene from '../components/PinScene'
import { Tilt } from '../components/fx'
import { Page, Stepper, StatusBadge, btnGhost, card } from '../components/ui'
import { ReportMap } from '../components/ReportMap'
import { fmt, loadReports } from '../lib/store'

export default function Detail() {
  const { id } = useParams()
  const created = (useLocation().state as { created?: boolean } | null)?.created
  const r = loadReports().find((x) => x.id === id)
  if (!r)
    return (
      <Page title="Laporan tidak ditemukan" intro="Kode laporan mungkin salah atau laporan sudah dihapus.">
        <Link to="/reports" className={btnGhost}>Lihat semua laporan</Link>
      </Page>
    )
  return (
    <Page wide title={r.title} intro={`${r.code} · ${r.category} · ${r.area} · ${fmt(r.createdAt)}`}>
      {created && (
        <motion.div role="status" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mb-8 grid overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-white to-[#dce8ff] shadow-soft dark:border-slate-800 dark:from-slate-900 dark:to-slate-800 sm:grid-cols-2">
          <div className="p-8 sm:p-10">
            <p className="text-sm font-semibold text-muted">Laporan terkirim</p>
            <p className="mt-1 font-display text-4xl font-extrabold tracking-tight text-progress-deep sm:text-5xl">{r.code}</p>
            <p className="mt-3 max-w-xs leading-relaxed text-muted">Simpan kode ini. Admin akan memeriksa laporanmu lebih dulu.</p>
          </div>
          <div className="relative h-52 sm:h-auto sm:min-h-[220px]">
            <PinScene drop className="absolute inset-0" />
          </div>
        </motion.div>
      )}
      <div className="mb-8"><Stepper status={r.status} /></div>
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3"><StatusBadge status={r.status} />{r.demo && <span className="text-xs text-muted">Data simulasi</span>}</div>
          {r.photo && <Tilt><img src={r.photo} alt={`Foto bukti: ${r.title}`} className="max-h-96 w-full rounded-2xl object-cover shadow-xl" /></Tilt>}
          <p className={`${card} p-6 leading-relaxed`}>{r.description}</p>
          <ReportMap reports={[r]} center={[r.lat, r.lng]} zoom={15} className="z-0 h-64" />
        </div>
        <section className={`${card} self-start p-6 lg:sticky lg:top-28 lg:col-span-5`} aria-labelledby="riwayat">
          <h2 id="riwayat" className="font-display text-2xl font-extrabold">Riwayat status</h2>
          <ol className="relative mt-5 space-y-6 border-l-2 border-line pl-6">
            {r.history.map((h, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: -16 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="relative">
                <span className={`absolute -left-[33px] top-1 size-4 rounded-full border-2 border-white dark:border-slate-900 ${i === r.history.length - 1 ? 'bg-progress ring-4 ring-progress/20' : 'bg-civic'}`} aria-hidden="true" />
                <StatusBadge status={h.status} />
                <p className="mt-1 text-sm">{h.note}</p>
                <p className="text-xs text-muted">{fmt(h.at)}</p>
              </motion.li>
            ))}
          </ol>
        </section>
      </div>
    </Page>
  )
}
