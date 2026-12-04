import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

const DAY = 864e5
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const short = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export function InflowChart({ items }: { items: Report[] }) {
  const [range, setRange] = useState<14 | 30>(14)
  const data = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const counts = new Map<string, number>()
    items.forEach((r) => {
      const k = dayKey(new Date(r.createdAt))
      counts.set(k, (counts.get(k) ?? 0) + 1)
    })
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
          <div className="inline-flex rounded-xl border border-line bg-white p-0.5" role="group" aria-label="Rentang waktu">
            {([14, 30] as const).map((v) => (
              <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)} className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-colors ${range === v ? 'bg-navy text-white' : 'text-muted hover:text-navy'}`}>{v} hari</button>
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
                x={x} width={bw * 0.64} y={T + ih - h} height={h} rx="3" fill={n ? '#2563eb' : '#e2e8f0'}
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
