import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { Report } from '../../lib/store'
import { Panel } from './Panel'

const DAY = 864e5
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const short = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export function InflowChart({ items }: { items: Report[] }) {
  const [range, setRange] = useState<14 | 30>(14)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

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
  const W = 600, H = 200, L = 28, B = 28, T = 16, ih = H - B - T, bw = (W - L) / range
  const y = (v: number) => T + ih - (v / max) * ih
  const active = hoverIdx !== null ? data[hoverIdx] : null

  return (
    <Panel
      title="Tren laporan masuk"
      subtitle="Distribusi harian laporan warga Kota Palu"
      className="lg:col-span-7"
      aside={
        <div className="flex items-center gap-3">
          <span className="font-mono font-semibold text-navy tabular-nums">
            {active ? `${short(active.d)}: ${active.n}` : `${sum} laporan`}
          </span>
          <div className="inline-flex rounded-xl border border-line bg-white p-0.5 dark:bg-slate-800" role="group" aria-label="Rentang waktu">
            {([14, 30] as const).map((v) => (
              <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)} className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-colors ${range === v ? 'bg-navy text-white dark:bg-civic' : 'text-muted hover:text-navy'}`}>{v} hari</button>
            ))}
          </div>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label={`Diagram batang jumlah laporan masuk per hari selama ${range} hari terakhir`}>
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#35b779" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.82" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity="0.16" strokeDasharray="4 4" strokeWidth="1" />
            <text x={0} y={y(t) + 4} fontSize="10" fill="currentColor" className="font-mono tabular-nums">{t}</text>
          </g>
        ))}
        {data.map(({ d, n }, i) => {
          const h = n ? Math.max(8, (n / max) * ih) : 3
          const x = L + i * bw + bw * 0.2
          const w = bw * 0.6
          const isHot = hoverIdx === i
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
              <rect x={L + i * bw} y={T} width={bw} height={ih} fill="transparent" />
              <motion.rect
                x={x}
                width={w}
                y={T + ih - h}
                height={h}
                rx={Math.min(6, w / 2)}
                fill={n ? (isHot ? '#f59e0b' : 'url(#barGrad)') : 'currentColor'}
                fillOpacity={n ? 1 : 0.16}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: i * 0.015, duration: 0.45, ease: 'easeOut' }}
                style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
              >
                <title>{`${short(d)}: ${n} laporan`}</title>
              </motion.rect>
              {(i % (range === 14 ? 2 : 5) === 0 || i === range - 1) && (
                <text x={x + w / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="currentColor" className="font-mono">{short(d)}</text>
              )}
            </g>
          )
        })}
      </svg>
    </Panel>
  )
}
