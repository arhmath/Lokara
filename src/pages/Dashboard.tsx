import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Footer, Header, StatusBadge, btnPrimary } from '../components/ui'
import { CountUp, Magnetic, SplitWords, Tilt } from '../components/fx'
import Towers from '../components/Towers'
import { statusHex, type Status } from '../data'
import { fmt, loadReports, type Report } from '../lib/store'
import { useAuth } from '../lib/auth'

const order: Status[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan', 'Selesai']
const prog = (s: Status) => (order.includes(s) ? order.indexOf(s) + 1 : 0.5)

export default function Dashboard() {
  const { user } = useAuth()
  const all = useMemo(() => loadReports(), [])
  const mine = all.filter((r) => r.owner === user?.email)
  const items = (mine.length ? mine : all).map((r) => ({ h: 0.6 + prog(r.status) * 0.55, color: statusHex[r.status] }))
  const n = (f: (r: Report) => boolean) => mine.filter(f).length
  const cards: [string, number, string][] = [
    ['Total laporan', mine.length, '#2563eb'],
    ['Menunggu verifikasi', n((r) => r.status === 'Menunggu Verifikasi'), '#f59e0b'],
    ['Dalam proses', n((r) => ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan'].includes(r.status)), '#6366f1'],
    ['Selesai', n((r) => r.status === 'Selesai'), '#35b779'],
  ]
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        <section className="grid overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-white via-[#f1f6ff] to-[#dce8ff] shadow-soft lg:grid-cols-12">
          <div className="p-8 lg:col-span-6 lg:p-12">
            <SplitWords as="h1" delay={0.1} text={`Halo, ${user?.name.split(' ')[0] ?? 'Warga'}.`} className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl" />
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-4 max-w-md leading-relaxed text-muted">
              {mine.length ? 'Tiap menara adalah satu laporanmu. Makin tinggi, makin dekat selesai.' : 'Kotamu masih kosong. Laporan pertamamu akan tumbuh jadi menara di sini.'}
            </motion.p>
            {!mine.length && <p className="mt-2 text-xs text-muted">Menara di samping adalah contoh data simulasi.</p>}
            <div className="mt-6"><Magnetic strength={0.15}><Link to="/dashboard/reports/create" className={btnPrimary}>Buat laporan</Link></Magnetic></div>
          </div>
          <div className="relative h-64 lg:col-span-6 lg:h-auto lg:min-h-[360px]">
            <Towers items={items} className="absolute inset-0" />
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Ringkasan laporan">
          {cards.map(([label, v, c], i) => (
            <motion.div key={label} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08 }}>
              <Tilt className="rounded-2xl border border-line bg-white p-5 shadow-soft">
                <span className="block h-1.5 w-10 rounded-full" style={{ background: c }} />
                <CountUp to={v} className="mt-4 block font-display text-4xl font-extrabold sm:text-5xl" />
                <p className="mt-1 text-sm text-muted">{label}</p>
              </Tilt>
            </motion.div>
          ))}
        </section>

        <section aria-labelledby="terbaru">
          <div className="flex items-center justify-between">
            <h2 id="terbaru" className="font-display text-2xl font-extrabold">Laporan terbaru</h2>
            <Link to="/dashboard/reports" className="text-sm font-semibold text-civic">Lihat semua</Link>
          </div>
          {mine.length ? (
            <ul className="mt-4 grid gap-3">
              {mine.slice(0, 4).map((r, i) => (
                <motion.li key={r.id} initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} >
                  <Link to={`/dashboard/reports/${r.id}`} className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-civic/50 hover:shadow-lift">
                    <div className="min-w-0"><p className="truncate font-semibold">{r.title}</p><p className="mt-1 text-sm text-muted">{r.code} · {r.area} · {fmt(r.createdAt)}</p></div>
                    <StatusBadge status={r.status} />
                  </Link>
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">Belum ada laporan. Temukan fasilitas rusak? Foto, tandai lokasinya, dan kirim.</p>
          )}
        </section>
      </main>
      <Footer />
    </>
  )
}
