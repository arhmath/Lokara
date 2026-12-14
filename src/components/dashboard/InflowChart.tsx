import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { TrendingUp } from 'lucide-react'
import type { Report } from '../../lib/store'
import { CountUp } from '../fx'

const DAY = 864e5
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const short = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

/** Bangun kurva Bezier kubik halus melewati titik-titik harian (monotone-style tension). */
function buildSmoothLine(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const t = 0.22
    const cp1x = p1.x + (p2.x - p0.x) * t
    const cp1y = p1.y + (p2.y - p0.y) * t
    const cp2x = p2.x - (p3.x - p1.x) * t
    const cp2y = p2.y - (p3.y - p1.y) * t
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

export function InflowChart({ items, regionLabel }: { items: Report[]; regionLabel?: string }) {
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
  const avg = (sum / range).toFixed(1)
  const max = Math.max(2, ...data.map((x) => x.n))
  const peakIdx = useMemo(() => {
    let idx = 0
    for (let i = 1; i < data.length; i++) {
      if (data[i].n > data[idx].n) idx = i
    }
    return idx
  }, [data])
  const peakDay = data[peakIdx]

  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max]
  const W = 620
  const H = 224
  const L = 28
  const R = 14
  const B = 28
  const T = 26
  const iw = W - L - R
  const ih = H - B - T
  const stepX = iw / Math.max(range - 1, 1)
  const y = (v: number) => T + ih - (v / max) * ih
  const active = hoverIdx !== null ? data[hoverIdx] : null

  const points = useMemo(
    () =>
      data.map(({ n }, i) => ({
        x: L + i * stepX,
        y: Math.min(T + ih, Math.max(T, y(n))),
      })),
    [data, stepX, max, ih],
  )

  const linePath = useMemo(() => buildSmoothLine(points), [points])
  const areaPath = useMemo(() => {
    if (!points.length) return ''
    const baseY = (T + ih).toFixed(1)
    return `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
  }, [linePath, points, ih])

  return (
    <section
      aria-label="Tren laporan masuk harian"
      className="flex min-w-0 flex-col justify-between rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-civic">
            <TrendingUp className="size-4" aria-hidden="true" />
            <span>Arus Masuk Harian {regionLabel ? `· ${regionLabel}` : ''}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-navy sm:text-xl">
            Intensitas Laporan {range} Hari Terakhir
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span>
              Total <strong className="font-extrabold text-navy tabular-nums"><CountUp to={sum} /></strong> laporan
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Rata-rata <strong className="font-extrabold text-navy tabular-nums">{avg}</strong>/hari
            </span>
            {peakDay && peakDay.n > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Puncak <strong className="font-extrabold text-coral tabular-nums">{peakDay.n}</strong> ({short(peakDay.d)})
                </span>
              </>
            )}
          </div>
        </div>

        <div
          className="inline-flex rounded-xl border border-line bg-cloud p-1 dark:border-slate-700 dark:bg-slate-800"
          role="group"
          aria-label="Rentang hari grafik tren"
        >
          {([14, 30] as const).map((v) => {
            const isSelected = range === v
            return (
              <button
                key={v}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setRange(v)
                  setHoverIdx(null)
                }}
                className={`relative min-h-11 rounded-lg px-3 py-1 text-xs font-bold transition-colors sm:min-h-8 ${
                  isSelected ? 'text-white' : 'text-muted hover:text-navy'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="inflow-range-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-civic shadow-sm"
                  />
                )}
                <span className="relative z-10">{v} hari</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="relative mt-5">
        <AnimatePresence mode="wait">
          {active && (
            <motion.div
              key={`${range}-${hoverIdx}`}
              initial={{ opacity: 0, y: 4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 2, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="pointer-events-none absolute right-2 top-0 z-10 inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/95 px-3 py-1.5 text-xs font-bold text-orange-950 shadow-sm dark:border-orange-800/70 dark:bg-orange-950/90 dark:text-orange-100"
            >
              <span className="size-2 rounded-full bg-coral" aria-hidden="true" />
              <span>{short(active.d)}:</span>
              <span className="font-display font-extrabold tabular-nums">{active.n} laporan</span>
            </motion.div>
          )}
        </AnimatePresence>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full text-muted"
          role="img"
          aria-label={`Diagram kurva tren laporan masuk selama ${range} hari terakhir dengan total ${sum} laporan`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={L}
                x2={W - R}
                y1={y(t)}
                y2={y(t)}
                stroke="currentColor"
                strokeOpacity={t === 0 ? 0.28 : 0.12}
                strokeDasharray={t === 0 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text x={0} y={y(t) + 4} fontSize="11" fill="currentColor" className="font-semibold tabular-nums">
                {t}
              </text>
            </g>
          ))}

          {/* Area isi lembut di bawah kurva (solid opacity, tanpa gradien) */}
          <motion.path
            key={`area-${range}-${sum}`}
            d={areaPath}
            fill="#2563eb"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.09 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          />

          {/* Kurva garis tren utama */}
          <motion.path
            key={`line-${range}-${sum}`}
            d={linePath}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Garis bidik vertikal + target interaksi per hari */}
          {data.map(({ d, n }, i) => {
            const pt = points[i]
            const isHot = hoverIdx === i
            const isPeak = peakDay && peakDay.n > 0 && i === peakIdx
            const hitW = Math.max(14, stepX)
            return (
              <g
                key={`${range}-${i}`}
                tabIndex={0}
                role="button"
                aria-label={`${short(d)}: ${n} laporan`}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onFocus={() => setHoverIdx(i)}
                onBlur={() => setHoverIdx(null)}
                onClick={() => setHoverIdx(i)}
                className="cursor-pointer outline-none"
              >
                <rect x={pt.x - hitW / 2} y={T - 6} width={hitW} height={ih + 12} fill="transparent" />

                {isHot && (
                  <line
                    x1={pt.x}
                    x2={pt.x}
                    y1={T}
                    y2={T + ih}
                    stroke="#ea580c"
                    strokeOpacity="0.4"
                    strokeDasharray="3 3"
                    strokeWidth="1.5"
                  />
                )}

                {isHot && (
                  <circle cx={pt.x} cy={pt.y} r={9} fill="#ea580c" fillOpacity="0.16" />
                )}

                {(n > 0 || isHot) && (
                  <motion.circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHot ? 5 : isPeak ? 4.5 : 3.2}
                    fill={isHot || isPeak ? '#ea580c' : '#ffffff'}
                    stroke={isHot || isPeak ? '#ffffff' : '#2563eb'}
                    strokeWidth={2}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.25 + i * 0.012, type: 'spring', stiffness: 320, damping: 20 }}
                  >
                    <title>{`${short(d)}: ${n} laporan`}</title>
                  </motion.circle>
                )}

                {isPeak && !isHot && (
                  <text
                    x={pt.x}
                    y={Math.max(12, pt.y - 10)}
                    fontSize="10.5"
                    textAnchor="middle"
                    fill="#ea580c"
                    className="font-extrabold tabular-nums"
                  >
                    {n}
                  </text>
                )}

                {(i % (range === 14 ? 2 : 5) === 0 || i === range - 1) && (
                  <text
                    x={pt.x}
                    y={H - 6}
                    fontSize="10.5"
                    textAnchor="middle"
                    fill="currentColor"
                    className={`tabular-nums ${isHot ? 'font-bold text-navy' : 'font-medium'}`}
                  >
                    {short(d)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
