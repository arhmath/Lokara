import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Footer, Header, btnPrimary } from '../components/ui'
import { CountUp, SplitWords } from '../components/fx'
import { allStatuses, statusHex, type Status } from '../data'
import { loadReports, type Report } from '../lib/store'
import { useAuth } from '../lib/auth'

const DAY = 864e5
const proses: Status[] = ['Terverifikasi', 'Dalam Koordinasi', 'Dalam Penanganan']
const belumSelesai: Status[] = ['Menunggu Verifikasi', ...proses]
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const short = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

function Panel({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white ${className}`}>
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="text-sm font-bold tracking-tight">{title}</h2>
        {aside && <div className="text-xs text-muted">{aside}</div>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

/** Laporan masuk per hari: diagram batang SVG dengan sumbu dan tooltip bawaan. */
function Inflow({ items }: { items: Report[] }) {
  const [range, setRange] = useState<14 | 30>(14)
  const data = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const counts = new Map<string, number>()
    items.forEach((r) => { const k = dayKey(new Date(r.createdAt)); counts.set(k, (counts.get(k) ?? 0) + 1) })
    return Array.from({ length: range }, (_, i) => {
      const d = new Date(today.getTime() - (range - 1 - i) * DAY)
      return { d, n: counts.get(dayKey(d)) ?? 0 }
    })
  }, [items, range])
  const sum = data.reduce((a, b) => a + b.n, 0)
  const max = Math.max(2, ...data.map((x) => x.n))
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max]
  const W = 600, H = 190, L = 24, B = 24, T = 8, ih = H - B - T, bw = (W - L) / range
  const y = (v: number) => T + ih - (v / max) * ih
  return (
    <Panel
      title="Laporan masuk"
      className="lg:col-span-7"
      aside={
        <div className="flex items-center gap-3">
          <span className="tabular-nums">{sum} laporan</span>
          <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="Rentang waktu">
            {([14, 30] as const).map((v) => (
              <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)} className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${range === v ? 'bg-navy text-white' : 'text-muted hover:text-navy'}`}>{v} hari</button>
            ))}
          </div>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Diagram batang jumlah laporan masuk per hari selama ${range} hari terakhir`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="#dbe4f0" strokeWidth="1" />
            <text x={0} y={y(t) + 4} fontSize="10" fill="#475569" className="tabular-nums">{t}</text>
          </g>
        ))}
        {data.map(({ d, n }, i) => {
          const h = n ? (n / max) * ih : 2
          const x = L + i * bw + bw * 0.18
          return (
            <g key={i}>
              <motion.rect
                x={x} width={bw * 0.64} y={T + ih - h} height={h} rx="2" fill={n ? '#2563eb' : '#e2e8f0'}
                initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.02, duration: 0.5, ease: 'easeOut' }}
                style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
              >
                <title>{`${short(d)}: ${n} laporan`}</title>
              </motion.rect>
              {(i % (range === 14 ? 2 : 5) === 0 || i === range - 1) && (
                <text x={x + bw * 0.32} y={H - 6} fontSize="10" textAnchor="middle" fill="#475569">{short(d)}</text>
              )}
            </g>
          )
        })}
      </svg>
    </Panel>
  )
}

/** Komposisi status: satu batang tersegmen, baris keterangan di bawahnya menyorot segmen yang sama. */
function StatusMix({ items }: { items: Report[] }) {
  const [hot, setHot] = useState<Status | null>(null)
  const rows = allStatuses.map((s) => ({ s, n: items.filter((r) => r.status === s).length }))
  const total = Math.max(items.length, 1)
  return (
    <Panel title="Komposisi status" aside={<span className="tabular-nums">{items.length} laporan</span>} className="lg:col-span-5">
      <div className="flex h-3 gap-px overflow-hidden rounded-full bg-line" aria-hidden="true">
        {rows.filter((r) => r.n).map(({ s, n }) => (
          <motion.div key={s} initial={{ width: 0 }} animate={{ width: `${(n / total) * 100}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} style={{ background: statusHex[s], opacity: hot && hot !== s ? 0.25 : 1 }} className="transition-opacity" />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-line text-sm">
        {rows.map(({ s, n }) => (
          <li key={s} onMouseEnter={() => setHot(s)} onMouseLeave={() => setHot(null)} className={`flex items-center gap-3 py-2 transition-opacity ${n === 0 ? 'opacity-45' : ''}`}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: statusHex[s] }} aria-hidden="true" />
            <span className="flex-1">{s}</span>
            <span className="w-8 text-right font-semibold tabular-nums">{n}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{Math.round((n / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function Categories({ items }: { items: Report[] }) {
  const rows = useMemo(() => {
    const m = new Map<string, number>()
    items.forEach((r) => m.set(r.category, (m.get(r.category) ?? 0) + 1))
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [items])
  const max = rows[0]?.[1] ?? 1
  return (
    <Panel title="Jenis masalah terbanyak" className="lg:col-span-5">
      <ol className="space-y-4">
        {rows.map(([name, n]) => (
          <li key={name}>
            <div className="flex items-baseline justify-between gap-4 text-sm"><span className="leading-snug">{name}</span><span className="font-semibold tabular-nums">{n}</span></div>
            <div className="mt-1.5 h-1.5 rounded-full bg-haze">
              <motion.div initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.6, ease: 'easeOut' }} style={{ width: `${(n / max) * 100}%`, originX: 0 }} className="h-full rounded-full bg-civic" />
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

/** Laporan yang belum selesai, diurutkan dari yang paling lama menunggu. */
function Waiting({ items, base }: { items: Report[]; base: string }) {
  const now = Date.now()
  const rows = items.filter((r) => belumSelesai.includes(r.status)).map((r) => ({ r, age: Math.max(0, Math.floor((now - new Date(r.createdAt).getTime()) / DAY)) })).sort((a, b) => b.age - a.age).slice(0, 5)
  return (
    <Panel title="Paling lama menunggu" aside={<Link to={`${base}/reports`} className="font-semibold text-civic hover:underline">Lihat semua</Link>} className="lg:col-span-7">
      {rows.length ? (
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Laporan yang belum selesai, dari yang paling lama</caption>
          <thead className="text-xs text-muted"><tr><th className="pb-2 font-medium">Laporan</th><th className="pb-2 font-medium">Status</th><th className="pb-2 text-right font-medium">Usia</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ r, age }) => (
              <tr key={r.id} className="group">
                <td className="max-w-0 py-3 pr-3">
                  <Link to={`${base}/reports/${r.id}`} className="block truncate font-semibold group-hover:text-civic">{r.title}</Link>
                  <span className="text-xs text-muted">{r.code} · {r.area}</span>
                </td>
                <td className="whitespace-nowrap py-3 pr-3"><span className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: statusHex[r.status] }} aria-hidden="true" />{r.status}</span></td>
                <td className={`whitespace-nowrap py-3 text-right font-semibold tabular-nums ${age >= 7 ? 'text-amber-700' : ''}`}>{age} hari</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="py-6 text-center text-muted">Tidak ada laporan yang sedang menunggu.</p>
      )}
    </Panel>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const all = useMemo(() => loadReports(), [])
  const mine = all.filter((r) => r.owner === user?.email)
  const sim = !mine.length
  const items = sim ? all : mine
  const count = (f: (r: Report) => boolean) => items.filter(f).length
  const total = items.length
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const cells: [string, number, string][] = [
    ['Total laporan', total, sim ? 'data simulasi' : 'laporan milikmu'],
    ['Menunggu verifikasi', count((r) => r.status === 'Menunggu Verifikasi'), `${pct(count((r) => r.status === 'Menunggu Verifikasi'))}% dari total`],
    ['Dalam proses', count((r) => proses.includes(r.status)), `${pct(count((r) => proses.includes(r.status)))}% dari total`],
    ['Selesai', count((r) => r.status === 'Selesai'), `${pct(count((r) => r.status === 'Selesai'))}% dari total`],
  ]
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <SplitWords as="h1" delay={0.05} text={`Halo, ${user?.name.split(' ')[0] ?? 'Warga'}.`} className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl" />
          </div>
          <Link to="/dashboard/reports/create" className={btnPrimary}>Buat laporan</Link>
        </div>
        {sim && <p className="mt-4 border-l-2 border-amber-400 pl-3 text-sm text-muted">Kamu belum punya laporan, jadi angka di bawah memakai data simulasi.</p>}

        <dl className="mt-8 grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-4 lg:divide-y-0" aria-label="Ringkasan laporan">
          {cells.map(([label, v, note]) => (
            <div key={label} className="px-5 py-4">
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
              <dd className="mt-2"><CountUp to={v} className="block font-display text-4xl font-extrabold tabular-nums" /><span className="text-xs text-muted">{note}</span></dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <Inflow items={items} />
          <StatusMix items={items} />
          <Categories items={items} />
          <Waiting items={items} base="/dashboard" />
        </div>
      </main>
      <Footer />
    </>
  )
}
