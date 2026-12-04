import { useEffect, useMemo, useRef, useState } from 'react'
import '../../lib/anatomy/iso.css'
import {
  coil,
  cylinder,
  fitProjection,
  iso,
  knurl,
  pathOf,
  radialTicks,
  slabOf,
  topTicks,
  type Flat,
  type LegendKey,
  type Point3,
  type Projection,
} from '../../lib/anatomy/iso-kit'
import { Dots, IsoFigure, Line, Plate, Solid } from '../../lib/anatomy/react/draw'
import { follow, useInView, useLoop, useStillness } from '../../lib/anatomy/react/live'
import { flow } from '../../data'

const W = 720
const H = 420

const STAGE_PCT = [15, 35, 60, 85, 100]
const STAGE_X = [-110, -55, 0, 55, 110]

const LEGEND: LegendKey[] = [
  { mark: 'raised', label: 'Pelat & rangka aluminium' },
  { mark: 'lit', label: 'Unit aktif (scanner & tahap terpilih)' },
  { mark: 'dim', label: 'Rel pemandu & dial kalibrasi' },
]

function buildStatic(P: Projection) {
  // 1. Alas utama + 4 kaki sudut + pelat label
  const base = slabOf({ x: -175, y: -115, w: 350, d: 230, r: 16 }, 0, 18, P)
  const feet: [number, number][] = [
    [-154, -94],
    [154, -94],
    [-154, 94],
    [154, 94],
  ]
  const footCyls = feet.map(([fx, fy]) => cylinder(fx, fy, 13, -10, 10, P, 24))
  const screws: Flat[] = [
    iso([-160, -100, 18.2], P),
    iso([160, -100, 18.2], P),
    iso([-160, 100, 18.2], P),
    iso([160, 100, 18.2], P),
  ]

  // Pelat label depan & penggaris skala
  const labelPlate = slabOf({ x: -160, y: 78, w: 120, d: 24, r: 4 }, 18, 4, P)
  const rulerStrip = slabOf({ x: -130, y: 36, w: 260, d: 18, r: 3 }, 18, 3, P)
  const rulerTicks = topTicks(-110, 110, 11, 5, 45, 21.2, [3, 6], P, 'x')

  // 2. Blok penahan rel kiri & kanan + rel baja kembar
  const leftBlock = slabOf({ x: -162, y: -34, w: 26, d: 68, r: 6 }, 18, 38, P)
  const rightBlock = slabOf({ x: 136, y: -34, w: 26, d: 68, r: 6 }, 18, 38, P)
  const railFront = slabOf({ x: -138, y: 12, w: 276, d: 8, r: 3 }, 34, 8, P)
  const railBack = slabOf({ x: -138, y: -20, w: 276, d: 8, r: 3 }, 34, 8, P)

  // 3. Manifold routing Kota Palu (belakang) + 5 soket tahap
  const manifold = slabOf({ x: -145, y: -96, w: 230, d: 44, r: 8 }, 18, 26, P)
  const sockets = STAGE_X.map((sx) => ({
    x: sx,
    body: cylinder(sx, -74, 12, 44, 8, P, 24),
  }))

  // 4. Dial pemilih putar (kiri depan)
  const knobBase = cylinder(-115, 72, 24, 18, 7, P, 32)
  const knobBody = cylinder(-115, 72, 19, 25, 17, P, 32)
  const knobKnurl = knurl(-115, 72, 19, 26, 40, 20, P)

  // 5. Dial gauge progres (kanan belakang)
  const gaugePedestal = slabOf({ x: 102, y: -96, w: 58, d: 52, r: 8 }, 18, 38, P)
  const gaugeBezel = cylinder(131, -70, 26, 56, 14, P, 36)
  const gaugeFace = cylinder(131, -70, 21, 69, 2, P, 36)
  const gaugeTicks = radialTicks(131, -70, 19, 11, 2, 71.3, [2.5, 4.5], P, -Math.PI * 0.85, Math.PI * 1.7)
  const gaugeCap = cylinder(131, -70, 4, 71, 4, P, 16)

  return {
    base,
    footCyls,
    screws,
    labelPlate,
    rulerStrip,
    rulerTicks,
    leftBlock,
    rightBlock,
    railFront,
    railBack,
    manifold,
    sockets,
    knobBase,
    knobBody,
    knobKnurl,
    gaugePedestal,
    gaugeBezel,
    gaugeFace,
    gaugeTicks,
    gaugeCap,
  }
}

export default function LokaraDispatchRig() {
  const [stage, setStage] = useState(0)
  const [paused, setPaused] = useState(false)
  const [readout, setReadout] = useState(`${flow[0].name} · ${STAGE_PCT[0]}%`)
  const stageRef = useRef(0)
  const posRef = useRef(STAGE_X[0])
  const needleRef = useRef(STAGE_PCT[0])

  const carriageGroupRef = useRef<SVGGElement>(null)
  const needleLineRef = useRef<SVGPathElement>(null)
  const dialPointerRef = useRef<SVGPathElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const inView = useInView(wrapRef)
  const still = useStillness()

  const P = useMemo<Projection>(() => {
    const pts: Point3[] = []
    for (const x of [-180, 180]) {
      for (const y of [-120, 120]) {
        for (const z of [-12, 86]) {
          pts.push([x, y, z])
        }
      }
    }
    return fitProjection(pts, W, H, { pad: 34 })
  }, [])

  const S = useMemo(() => buildStatic(P), [P])

  const carriageParts = useMemo(() => {
    const body = slabOf({ x: -24, y: -28, w: 48, d: 56, r: 8 }, 28, 26, P)
    const bushFront = slabOf({ x: -28, y: 8, w: 56, d: 16, r: 4 }, 30, 16, P)
    const bushBack = slabOf({ x: -28, y: -24, w: 56, d: 16, r: 4 }, 30, 16, P)
    const lensHousing = cylinder(0, 0, 14, 54, 14, P, 28)
    const plunger = cylinder(0, 0, 5, 68, 16, P, 18)
    const spring = coil(55, 73, [0, 0], 9, 4, 'y', P)
    return { body, bushFront, bushBack, lensHousing, plunger, spring }
  }, [P])

  const unitX = useMemo(() => {
    const a = iso([0, 0, 0], P)
    const b = iso([1, 0, 0], P)
    return [b[0] - a[0], b[1] - a[1]] as const
  }, [P])

  const selectStage = (next: number, manual = true) => {
    const idx = ((next % flow.length) + flow.length) % flow.length
    setStage(idx)
    stageRef.current = idx
    setReadout(`${flow[idx].name} · ${STAGE_PCT[idx]}%`)
    if (manual) setPaused(true)
  }

  useEffect(() => {
    if (paused || still || !inView) return
    const id = window.setInterval(() => {
      const next = (stageRef.current + 1) % flow.length
      stageRef.current = next
      setStage(next)
      setReadout(`${flow[next].name} · ${STAGE_PCT[next]}%`)
    }, 3200)
    return () => window.clearInterval(id)
  }, [paused, still, inView])

  useLoop(
    (dt) => {
      const targetX = STAGE_X[stageRef.current]
      const targetPct = STAGE_PCT[stageRef.current]
      posRef.current = still ? targetX : follow(posRef.current, targetX, dt, 0.14)
      needleRef.current = still ? targetPct : follow(needleRef.current, targetPct, dt, 0.16)

      if (carriageGroupRef.current) {
        const dx = posRef.current * unitX[0]
        const dy = posRef.current * unitX[1]
        carriageGroupRef.current.setAttribute('transform', `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`)
      }

      if (needleLineRef.current) {
        const ang = -Math.PI * 0.85 + (needleRef.current / 100) * Math.PI * 1.7
        const tip: Point3 = [131 + Math.cos(ang) * 16, -70 + Math.sin(ang) * 16, 72]
        const tail = iso([131, -70, 72], P)
        needleLineRef.current.setAttribute('d', pathOf([tail, iso(tip, P)]))
      }

      if (dialPointerRef.current) {
        const pAng = -Math.PI * 0.75 + ((posRef.current - STAGE_X[0]) / 220) * Math.PI * 1.5
        const center = iso([-115, 72, 42.5], P)
        const edge = iso([-115 + Math.cos(pAng) * 15, 72 + Math.sin(pAng) * 15, 42.5], P)
        dialPointerRef.current.setAttribute('d', pathOf([center, edge]))
      }
      return true
    },
    inView,
  )

  return (
    <div ref={wrapRef} className="iso" data-theme="light">
      <Plate
        fig="Fig 1"
        title="Meja Pengarah Laporan LOKARA"
        hint="Klik mesin atau pilih tahap 1–5"
        readout={readout}
        keys={LEGEND}
        caption="Setiap perubahan status menggeser unit pemindai optik di rel ganda, menyalakan soket koordinasi Kota Palu, dan menggerakkan jarum progres."
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => selectStage(stage + 1)}
          onKeyDown={(e) => {
            if (e.key >= '1' && e.key <= '5') selectStage(Number(e.key) - 1)
            if (e.key === 'ArrowRight') selectStage(stage + 1)
            if (e.key === 'ArrowLeft') selectStage(stage - 1)
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              selectStage(stage + 1)
            }
          }}
          className="cursor-pointer outline-none"
          aria-label="Figur isometrik interaktif alur pelaporan LOKARA Kota Palu"
        >
          <IsoFigure width={W} height={H} label="Meja Pengarah Laporan LOKARA Kota Palu">
            {S.footCyls.map((f, i) => (
              <Solid key={i} paths={f} tone="lo" />
            ))}

            <Solid paths={S.base} tone="hi" />
            <Dots points={S.screws} size={2.2} tone="lo" />
            <Solid paths={S.labelPlate} tone="mid" />
            <Solid paths={S.rulerStrip} tone="hi" />
            <Line d={S.rulerTicks.major} tone="lo" />
            <Line d={S.rulerTicks.minor} tone="faint" />

            <Solid paths={S.manifold} tone="mid" />
            {S.sockets.map((sk, i) => (
              <Solid key={sk.x} paths={sk.body} tone={i === stage ? 'hi' : 'lo'} lit={i === stage} />
            ))}

            <Solid paths={S.gaugePedestal} tone="mid" />
            <Solid paths={S.gaugeBezel} tone="lo" />
            <Solid paths={S.gaugeFace} tone="hi" />
            <Line d={S.gaugeTicks.major} tone="lo" />
            <Line d={S.gaugeTicks.minor} tone="faint" />
            <path ref={needleLineRef} d={pathOf([iso([131, -70, 72], P), iso([131, -70, 72], P)])} className="iso-line" data-tone="red" fill="none" />
            <Solid paths={S.gaugeCap} tone="lo" />

            <Solid paths={S.leftBlock} tone="mid" />
            <Solid paths={S.railBack} tone="mid" />

            <g ref={carriageGroupRef}>
              <Solid paths={carriageParts.bushBack} tone="lo" />
              <Solid paths={carriageParts.body} tone="hi" />
              <Solid paths={carriageParts.bushFront} tone="lo" />
              <Solid paths={carriageParts.lensHousing} tone="hi" lit />
              <Line d={carriageParts.spring.back} tone="mid" />
              <Solid paths={carriageParts.plunger} tone="hi" />
              <Line d={carriageParts.spring.front} tone="mid" />
            </g>

            <Solid paths={S.railFront} tone="mid" />
            <Solid paths={S.rightBlock} tone="mid" />

            <Solid paths={S.knobBase} tone="lo" />
            <Solid paths={S.knobBody} tone="mid" />
            <Line d={S.knobKnurl} tone="lo" />
            <path ref={dialPointerRef} d={pathOf([iso([-115, 72, 42.5], P), iso([-115, 72, 42.5], P)])} className="iso-line" data-tone="blue" fill="none" />
          </IsoFigure>
        </div>
      </Plate>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {flow.map((s, i) => (
          <button
            key={s.name}
            type="button"
            onClick={() => selectStage(i)}
            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              stage === i
                ? 'border-civic bg-civic text-white shadow-sm'
                : 'border-line bg-white text-muted hover:border-civic/40 hover:text-navy'
            }`}
          >
            {i + 1}. {s.name}
          </button>
        ))}
        {paused && (
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="ml-auto cursor-pointer text-xs font-semibold text-civic hover:underline"
          >
            Putar otomatis
          </button>
        )}
      </div>
    </div>
  )
}
